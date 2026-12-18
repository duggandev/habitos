import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const REMINDER_OFFSETS = [12, 6, 1] as const;
const REMINDER_WINDOW_MINUTES = 5;
const ENTRY_LOOKBACK_HOURS = 36;

type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

function publishableKey(): string {
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) return legacy;
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (!keys) throw new Error("Supabase no proporcionó una clave publicable");
  return JSON.parse(keys).default;
}

function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Falta configuración de Supabase en el servidor");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function authenticatedUser(request: Request) {
  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
  if (!accessToken) return null;

  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("Supabase no está configurado");
  const client = createClient(url, publishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await client.auth.getUser(accessToken);
  if (error || !user) return null;
  return user;
}

function localParts(instant: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
  };
}

function logicalDate(instant: Date, timeZone: string, cutoffHour: number): string {
  const local = localParts(instant, timeZone);
  const shifted = new Date(Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour - Math.min(23, Math.max(0, Math.trunc(cutoffHour || 0))),
  ));
  return shifted.toISOString().slice(0, 10);
}

function dueReminderOffsets(
  instant: Date,
  timeZone: string,
  cutoffHour: number,
): number[] {
  const local = localParts(instant, timeZone);
  if (local.minute >= REMINDER_WINDOW_MINUTES) return [];

  return REMINDER_OFFSETS.filter((offset) =>
    local.hour === ((cutoffHour - offset + 24) % 24)
  );
}

function sameSecret(left: string, right: string): Promise<boolean> {
  if (!left || !right) return Promise.resolve(false);
  return Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(left)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(right)),
  ]).then(([leftDigest, rightDigest]) => {
    const a = new Uint8Array(leftDigest);
    const b = new Uint8Array(rightDigest);
    let difference = 0;
    for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
    return difference === 0;
  });
}

async function setPushSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
) {
  if (
    typeof subscription.endpoint !== "string" ||
    !subscription.endpoint.startsWith("https://") ||
    subscription.endpoint.length > 2048 ||
    typeof subscription.keys?.p256dh !== "string" ||
    typeof subscription.keys?.auth !== "string"
  ) {
    return json({ error: "Suscripción de notificaciones no válida" }, 400);
  }

  const { error } = await serviceClient().from("habit_push_subscriptions").upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    updated_at: new Date().toISOString(),
  }, { onConflict: "endpoint" });
  if (error) throw error;
  return json({ enabled: true });
}

async function sendReminders() {
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Web Push todavía no está configurado");
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const admin = serviceClient();
  const subscriptions: PushSubscriptionRow[] = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await admin
      .from("habit_push_subscriptions")
      .select("id,user_id,endpoint,p256dh,auth")
      .order("id")
      .range(start, start + 499);
    if (error) throw error;
    subscriptions.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }

  const subscriptionsByUser = new Map<string, PushSubscriptionRow[]>();
  for (const subscription of subscriptions) {
    const group = subscriptionsByUser.get(subscription.user_id) ?? [];
    group.push(subscription);
    subscriptionsByUser.set(subscription.user_id, group);
  }

  const now = new Date();
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const [userId, userSubscriptions] of subscriptionsByUser) {
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("timezone,day_cutoff_hour")
      .eq("id", userId)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) {
      skipped += 1;
      continue;
    }

    let timeZone = profile.timezone || "UTC";
    try {
      new Intl.DateTimeFormat("en", { timeZone }).format(now);
    } catch {
      timeZone = "UTC";
    }
    const cutoffHour = Math.min(23, Math.max(0, Math.trunc(profile.day_cutoff_hour ?? 0)));
    const offsets = dueReminderOffsets(now, timeZone, cutoffHour);
    if (offsets.length === 0) {
      skipped += 1;
      continue;
    }

    const memberships = await admin
      .from("group_members")
      .select("group_id")
      .eq("user_id", userId);
    if (memberships.error) throw memberships.error;
    const groupIds = (memberships.data ?? []).map((membership) => membership.group_id);

    let habitsQuery = admin
      .from("habits")
      .select("id")
      .eq("archived", false);
    habitsQuery = groupIds.length > 0
      ? habitsQuery.or(`user_id.eq.${userId},group_id.in.(${groupIds.join(",")})`)
      : habitsQuery.eq("user_id", userId);
    const { data: habits, error: habitsError } = await habitsQuery;
    if (habitsError) throw habitsError;
    const habitIds = (habits ?? []).map((habit) => habit.id);
    if (habitIds.length === 0) {
      skipped += 1;
      continue;
    }

    const logicalDay = logicalDate(now, timeZone, cutoffHour);
    const entryLookback = new Date(now.getTime() - ENTRY_LOOKBACK_HOURS * 60 * 60 * 1000);
    const { data: entries, error: entriesError } = await admin
      .from("habit_entries")
      .select("habit_id,created_at")
      .eq("user_id", userId)
      .in("habit_id", habitIds)
      .gte("created_at", entryLookback.toISOString());
    if (entriesError) throw entriesError;

    const completedHabitIds = new Set(
      (entries ?? [])
        .filter((entry) => logicalDate(new Date(entry.created_at), timeZone, cutoffHour) === logicalDay)
        .map((entry) => entry.habit_id),
    );
    const pendingCount = habitIds.length - completedHabitIds.size;
    if (pendingCount <= 0) {
      skipped += 1;
      continue;
    }

    for (const offset of offsets) {
      const { data: claimed, error: claimError } = await admin.rpc(
        "claim_habit_notification_delivery",
        {
          p_user_id: userId,
          p_logical_date: logicalDay,
          p_reminder_offset: offset,
        },
      );
      if (claimError) throw claimError;
      if (!claimed) {
        skipped += 1;
        continue;
      }

      let delivered = false;
      const body = offset === 1
        ? `Te queda 1 hora para completar tus hábitos de hoy. Tienes ${pendingCount} pendiente${pendingCount === 1 ? "" : "s"}.`
        : `Te quedan ${offset} horas para completar tus hábitos de hoy. Tienes ${pendingCount} pendiente${pendingCount === 1 ? "" : "s"}.`;

      for (const subscription of userSubscriptions) {
        try {
          await webpush.sendNotification({
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          }, JSON.stringify({
            title: "¡Recordatorio de hábitos!",
            options: {
              body,
              icon: "/icons/icon-192x192.png",
              badge: "/icons/icon-72x72.png",
              tag: `habit-reminder-${logicalDay}-${offset}`,
              data: { url: "/inicio" },
            },
          }));
          delivered = true;
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            const { error: deleteError } = await admin
              .from("habit_push_subscriptions")
              .delete()
              .eq("id", subscription.id);
            if (deleteError) throw deleteError;
          } else {
            console.error("Falló la entrega Web Push", statusCode ?? "sin estado");
          }
        }
      }

      const { error: deliveryError } = await admin
        .from("habit_notification_deliveries")
        .update({
          status: delivered ? "sent" : "failed",
          sent_at: delivered ? new Date().toISOString() : null,
        })
        .eq("user_id", userId)
        .eq("logical_date", logicalDay)
        .eq("reminder_offset", offset);
      if (deliveryError) throw deliveryError;
      if (delivered) sent += 1;
      else failed += 1;
    }
  }

  return { sent, skipped, failed };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const body = await request.json().catch(() => ({})) as {
      action?: string;
      subscription?: { endpoint: string; keys: { p256dh: string; auth: string } };
      endpoint?: string;
    };

    if (body.action === "run_reminders") {
      const expected = Deno.env.get("HABIT_NOTIFICATION_CRON_SECRET") ?? "";
      const supplied = request.headers.get("x-cron-secret") ?? "";
      if (!await sameSecret(supplied, expected)) return json({ error: "No autorizado" }, 401);
      return json(await sendReminders());
    }

    const user = await authenticatedUser(request);
    if (!user) return json({ error: "Debes iniciar sesión" }, 401);

    if (body.action === "public_key") {
      const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
      if (!publicKey) return json({ error: "Web Push todavía no está configurado" }, 503);
      return json({ publicKey });
    }

    if (body.action === "subscribe" && body.subscription) {
      return await setPushSubscription(user.id, body.subscription);
    }

    if (body.action === "unsubscribe" && typeof body.endpoint === "string") {
      const { error } = await serviceClient()
        .from("habit_push_subscriptions")
        .delete()
        .eq("user_id", user.id)
        .eq("endpoint", body.endpoint);
      if (error) throw error;
      return json({ enabled: false });
    }

    if (body.action === "status" && typeof body.endpoint === "string") {
      const { data, error } = await serviceClient()
        .from("habit_push_subscriptions")
        .select("id")
        .eq("user_id", user.id)
        .eq("endpoint", body.endpoint)
        .maybeSingle();
      if (error) throw error;
      return json({ enabled: Boolean(data) });
    }

    return json({ error: "Acción no válida" }, 400);
  } catch (error) {
    console.error("habit-notifications error", error);
    return json({ error: error instanceof Error ? error.message : "No se pudo completar la solicitud" }, 500);
  }
});
