import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type AdviceCategory = "motivacion" | "mejora_habito" | "nuevo_habito" | "reto" | "celebracion" | "felicitacion" | "ruptura_racha";
type HabitRow = {
  title: string;
  kind: "hacer" | "dejar";
  archived: boolean;
  habit_entries: Array<{ status: "exito" | "fallo"; entry_date: string; created_at: string }> | null;
};
type HabitContextRow = [string, "H" | "D", "E" | "F" | "-", number, number, number, number, number];

function isLegacyAdvice(advice: { title?: string; content?: string } | null): boolean {
  if (!advice) return false;
  const legacyTitles = new Set(["Mantén tu impulso", "Un paso hoy"]);
  return legacyTitles.has(advice.title ?? "") && (
    advice.content?.startsWith("Tienes ") === true ||
    advice.content?.startsWith("Comienza con un hábito pequeño") === true ||
    advice.content?.startsWith("El progreso se reinicia") === true
  );
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

function getPublishableKey(): string {
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) return legacy;
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (!keys) throw new Error("Supabase no proporcionó una clave publicable");
  return JSON.parse(keys).default;
}

function logicalDate(timeZone: string, cutoffHour: number, instant = new Date()): string {
  let validTimeZone = timeZone || "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: validTimeZone }).format(); } catch { validTimeZone = "UTC"; }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: validTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const shifted = new Date(Date.UTC(
    value("year"), value("month") - 1, value("day"),
    value("hour") - Math.min(23, Math.max(0, Math.trunc(cutoffHour || 0))),
  ));
  return shifted.toISOString().slice(0, 10);
}

function parseModelJson(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object") return value as Record<string, unknown>;
  if (typeof value !== "string") throw new Error("Cloudflare devolvió una respuesta vacía");
  const clean = value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(clean);
}

function decodeSpanishEntities(value: unknown): string {
  const entities: Record<string, string> = {
    amp: "&", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú",
    ntilde: "ñ", uuml: "ü", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó",
    Uacute: "Ú", Ntilde: "Ñ", Uuml: "Ü", iquest: "¿", iexcl: "¡",
  };
  return String(value ?? "").replace(/&([A-Za-z]+);/g, (match, name) => entities[name] ?? match);
}

async function runModel(
  messages: Array<{ role: "system" | "user"; content: string }>,
  schema: Record<string, unknown>,
  maxTokens: number,
  temperature = 0.4,
) {
  const token = Deno.env.get("TOKEN_IA_CLOUDFLARE");
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const model = Deno.env.get("CLOUDFLARE_AI_MODEL") || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  if (!token || !accountId) throw new Error("La IA no está configurada en el servidor");

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messages, temperature, max_tokens: maxTokens,
        response_format: { type: "json_schema", json_schema: schema },
      }),
    },
  );
  const payload = await response.json().catch(() => null) as {
    success?: boolean;
    result?: { response?: unknown };
    errors?: Array<{ message?: string }>;
  } | null;
  if (!response.ok || !payload?.success) {
    console.error("Cloudflare Workers AI error", response.status, payload?.errors);
    throw new Error("Cloudflare no pudo generar una respuesta");
  }
  return parseModelJson(payload.result?.response);
}

function dateMinusDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

function streakFor(entries: HabitRow["habit_entries"], today: string): number {
  const successes = new Set((entries ?? []).filter((entry) => entry.status === "exito").map((entry) => entry.entry_date));
  const hasEntryToday = (entries ?? []).some((entry) => entry.entry_date === today);
  if (hasEntryToday && !successes.has(today)) return 0;
  let cursor = successes.has(today) ? today : dateMinusDays(today, 1);
  if (!successes.has(cursor)) return 0;
  let streak = 0;
  while (successes.has(cursor)) {
    streak += 1;
    cursor = dateMinusDays(cursor, 1);
  }
  return streak;
}

function compactHabitContext(habits: HabitRow[], today: string): HabitContextRow[] {
  const active = habits.filter((habit) => !habit.archived);
  const since7 = dateMinusDays(today, 6);
  const since30 = dateMinusDays(today, 29);
  return active.slice(0, 15).map((habit) => {
      const entries = habit.habit_entries ?? [];
      const week = entries.filter((entry) => entry.entry_date >= since7 && entry.entry_date <= today);
      const month = entries.filter((entry) => entry.entry_date >= since30 && entry.entry_date <= today);
      const todayEntry = entries.find((entry) => entry.entry_date === today);
      return [
        habit.title.slice(0, 60),
        habit.kind === "hacer" ? "H" : "D",
        todayEntry?.status === "exito" ? "E" : todayEntry?.status === "fallo" ? "F" : "-",
        week.filter((entry) => entry.status === "exito").length,
        week.length,
        month.filter((entry) => entry.status === "exito").length,
        month.length,
        streakFor(entries, today),
      ] as HabitContextRow;
    });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const accessToken = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!accessToken) return json({ error: "Debes iniciar sesión" }, 401);
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, getPublishableKey(), {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Sesión inválida o vencida" }, 401);

    const body = await request.json().catch(() => ({})) as {
      action?: string;
      goal?: string;
      force?: boolean;
      period?: "today" | "yesterday";
    };
    const [{ data: habits, error: habitsError }, { data: profile, error: profileError }] = await Promise.all([
      supabase.from("habits").select("title,kind,archived,habit_entries(status,entry_date,created_at)").eq("user_id", user.id),
      supabase.from("profiles").select("timezone,day_cutoff_hour").eq("id", user.id).single(),
    ]);
    if (habitsError) throw habitsError;
    if (profileError) throw profileError;
    const today = logicalDate(profile.timezone, profile.day_cutoff_hour);
    const localizedHabits = ((habits ?? []) as HabitRow[]).map((habit) => ({
      ...habit,
      habit_entries: (habit.habit_entries ?? []).map((entry) => ({
        ...entry,
        entry_date: logicalDate(
          profile.timezone,
          profile.day_cutoff_hour,
          new Date(entry.created_at),
        ),
      })),
    }));
    const context = compactHabitContext(localizedHabits, today);

    if (body.action === "habit_suggestions") {
      const goal = body.goal?.trim().slice(0, 240);
      if (!goal) return json({ error: "Escribe una meta válida" }, 400);
      const result = await runModel([
        {
          role: "system",
          content: "Diseñador experto de hábitos. Español natural, sin abreviaturas. Convierte la meta en acciones pequeñas, observables y sostenibles. Cada hábito indica qué hacer y cuándo o cuánto. Devuelve títulos listos para guardar, sin explicaciones ni duplicados. Sólo JSON.",
        },
        {
          role: "user",
          content: `Meta:${goal}\nYa existen:${JSON.stringify(context.map(([title]) => title))}\nCrea 3 hábitos para hacer y 3 para dejar, distintos y directamente relacionados con la meta. HACER en afirmativo, p. ej. "Camina 10 minutos después de almorzar". DEJAR comienza con Deja/Evita/Limita, p. ej. "Deja el móvil fuera al acostarte". Máximo 80 caracteres.`,
        },
      ], {
          type: "object",
          properties: {
            hacer: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", minLength: 20, maxLength: 80 } },
            dejar: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", minLength: 20, maxLength: 80 } },
          },
          required: ["hacer", "dejar"], additionalProperties: false,
      }, 300, 0.35);
      const clean = (value: unknown) => Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().replace(/^[,;:.\-\s]+/, "").slice(0, 80)).filter(Boolean).slice(0, 3)
        : [];
      const suggestions = { hacer: clean(result.hacer), dejar: clean(result.dejar) };
      if (suggestions.hacer.length !== 3 || suggestions.dejar.length !== 3) throw new Error("La IA devolvió sugerencias incompletas");
      return json(suggestions);
    }

    if (body.action === "daily_advice") {
      const adviceDate = body.period === "yesterday" ? dateMinusDays(today, 1) : today;
      const { data: existingRows, error: existingError } = await supabase.from("coach_advice").select("*")
        .eq("user_id", user.id).eq("advice_date", adviceDate).order("position");
      if (existingError) throw existingError;
      const existing = existingRows ?? [];
      if (body.period === "yesterday") {
        return json({ advices: existing, date: adviceDate });
      }
      if (!body.force && existing.length > 0 && existing.every((advice) => !isLegacyAdvice(advice))) {
        return json({ advices: existing, date: adviceDate });
      }
      const nextPosition = existing.reduce(
        (maximum, advice) => Math.max(maximum, Number(advice.position) || 0), 0,
      ) + 1;
      const adviceItemSchema = (categories: AdviceCategory[]) => ({
        type: "object",
        properties: {
          category: { type: "string", enum: categories },
          title: { type: "string", minLength: 18, maxLength: 70 },
          content: { type: "string", minLength: 220, maxLength: 600 },
        },
        required: ["category", "title", "content"], additionalProperties: false,
      });
      const result = await runModel([
        {
          role: "system",
          content: "Coach experto en cambio conductual. Tú haces el análisis: nunca pidas al usuario revisar, analizar, identificar, considerar o mejorar algo sin decir exactamente qué hacer. Éxito significa un día cumplido, no repeticiones. Usa cifras reales; no inventes horarios, problemas ni diagnósticos. Con menos de 5 registros habla de inicio, no de tendencia. Cada acción indica un disparador, objeto o duración. Prohibidos consejos genéricos, obvios y repetidos. Sólo JSON.",
        },
        {
          role: "user",
          content: `Datos [hábito,H=hacer/D=dejar,hoy E/F/-,éxitos7,registros7,éxitos30,registros30,racha]:${JSON.stringify(context)}\nYa dados:${JSON.stringify(existing.map((item) => item.title).slice(-12))}\nGenera: progreso = cita la mejor evidencia real; si no hay fallos celebra sin fingir un problema. mejora = técnica específica para la menor constancia; si hay pocos datos, estabiliza una señal sin afirmar tendencia. reto = hábito mínimo complementario ≤5 min, nunca una repetición extra del hábito. No repitas temas ya dados. Cada contenido: 3–5 frases, evidencia breve, **Por qué:** explicación concreta y **Hazlo así:** un solo paso ejecutable. No repitas el título ni uses encabezados ###.`,
        },
      ], {
          type: "object",
          properties: {
            progreso: adviceItemSchema(["motivacion", "celebracion", "felicitacion"]),
            mejora: adviceItemSchema(["mejora_habito", "ruptura_racha"]),
            reto: adviceItemSchema(["nuevo_habito", "reto"]),
          },
          required: ["progreso", "mejora", "reto"], additionalProperties: false,
      }, 800, 0.45);
      const generated = [result.progreso, result.mejora, result.reto]
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
      if (generated.length !== 3) throw new Error("La IA no devolvió tres consejos");
      const allowedCategories: AdviceCategory[] = ["motivacion", "mejora_habito", "nuevo_habito", "reto", "celebracion", "felicitacion", "ruptura_racha"];
      const rows = generated.map((advice, index) => ({
        user_id: user.id,
        advice_date: adviceDate,
        position: nextPosition + index,
        title: decodeSpanishEntities(advice.title ?? `Consejo ${index + 1}`).trim().replace(/^#+\s*/, "").slice(0, 70),
        content: decodeSpanishEntities(advice.content).trim().slice(0, 600),
        category: allowedCategories.includes(advice.category as AdviceCategory)
          ? advice.category as AdviceCategory
          : "mejora_habito",
      }));
      if (rows.some((row) => !row.content)) throw new Error("La IA devolvió un consejo vacío");
      const { error } = await supabase.from("coach_advice")
        .upsert(rows, {
          onConflict: "user_id,advice_date,position",
          ignoreDuplicates: true,
        });
      if (error) throw error;
      const { data: currentRows, error: currentError } = await supabase.from("coach_advice").select("*")
        .eq("user_id", user.id).eq("advice_date", adviceDate).order("position");
      if (currentError) throw currentError;
      return json({ advices: currentRows ?? [], date: adviceDate });
    }

    return json({ error: "Acción de IA no válida" }, 400);
  } catch (error) {
    console.error("ai-assistant error", error);
    return json({ error: error instanceof Error ? error.message : "No se pudo completar la solicitud" }, 500);
  }
});
