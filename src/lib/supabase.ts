import { createClient } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en .env');
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

// Renew early so requests never leave with a JWT that is about to expire.
// Sharing this promise also prevents concurrent refresh-token rotations.
const REFRESH_MARGIN_SECONDS = 90;
let refreshInFlight: Promise<Session | null> | null = null;

function shouldRefresh(session: Session): boolean {
  if (!session.expires_at) return false;
  return session.expires_at <= Math.floor(Date.now() / 1000) + REFRESH_MARGIN_SECONDS;
}

function isTransientRefreshError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!error || typeof error !== 'object' || !('status' in error)) return false;

  const status = Number(error.status);
  return status === 0 || status === 429 || status >= 500;
}

export async function getValidSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const currentSession = data.session;
  if (!currentSession || !shouldRefresh(currentSession)) return currentSession;

  if (!refreshInFlight) {
    refreshInFlight = supabase.auth
      .refreshSession()
      .then(({ data: refreshed, error: refreshError }) => {
        if (refreshError) throw refreshError;
        return refreshed.session;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }

  try {
    return await refreshInFlight;
  } catch (error) {
    // A short network outage should not discard a token that is still usable.
    if (
      isTransientRefreshError(error)
      && (!currentSession.expires_at || currentSession.expires_at > Math.floor(Date.now() / 1000) + 5)
    ) {
      return currentSession;
    }
    throw error;
  }
}

export async function getValidAccessToken(): Promise<string | null> {
  return (await getValidSession())?.access_token ?? null;
}

export async function requireUserId(): Promise<string> {
  const session = await getValidSession();
  if (!session) throw new Error('Debes iniciar sesion para continuar');

  const { data, error } = await supabase.auth.getUser(session.access_token);
  if (error || !data.user) throw new Error('Debes iniciar sesión para continuar');
  return data.user.id;
}

export function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}
