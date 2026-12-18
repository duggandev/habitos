import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useNavigate } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { getValidAccessToken, getValidSession, supabase } from '@/lib/supabase';

type AuthValue = {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: User | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    let authRevision = 0;

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authRevision += 1;
      setSession(nextSession);
      setIsLoaded(true);
    });

    const initialRevision = authRevision;
    void getValidSession()
      .then((storedSession) => {
        if (active && authRevision === initialRevision) setSession(storedSession);
      })
      .catch((error: unknown) => {
        // A temporary network failure must not erase the stored session.
        console.warn('No se pudo validar la sesion guardada:', error);
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });

    const revalidateSession = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const revisionBeforeValidation = authRevision;
      void getValidSession()
        .then((validSession) => {
          if (active && authRevision === revisionBeforeValidation) setSession(validSession);
        })
        .catch((error: unknown) => {
          // Keep the current session and retry when connectivity returns.
          console.warn('No se pudo renovar la sesion:', error);
        });
    };

    document.addEventListener('visibilitychange', revalidateSession);
    window.addEventListener('online', revalidateSession);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', revalidateSession);
      window.removeEventListener('online', revalidateSession);
      listener.subscription.unsubscribe();
    };
  }, []);

  const getToken = useCallback(() => getValidAccessToken(), []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const value = useMemo<AuthValue>(() => ({
    isLoaded,
    isSignedIn: Boolean(session?.user),
    userId: session?.user.id ?? null,
    user: session?.user ?? null,
    getToken,
    signOut,
  }), [getToken, isLoaded, session, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return value;
}

export function SignedIn({ children }: { children: React.ReactNode }) {
  return useAuth().isSignedIn ? <>{children}</> : null;
}

type AuthFormProps = { afterSignInUrl?: string; afterSignUpUrl?: string; signUpUrl?: string; signInUrl?: string; appearance?: unknown };

function AuthForm({ mode, afterUrl }: { mode: 'signIn' | 'signUp'; afterUrl: string }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setMessage(null);
    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate(afterUrl, { replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
        if (error) throw error;
        if (data.session) navigate(afterUrl, { replace: true });
        else setMessage('Revisa tu correo para confirmar la cuenta.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo completar la autenticación');
    } finally { setLoading(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-gray-900 p-6 text-white shadow-xl">
      <div><h2 className="text-2xl font-bold">{mode === 'signIn' ? 'Iniciar sesión' : 'Crear cuenta'}</h2><p className="mt-1 text-sm text-gray-400">{mode === 'signIn' ? 'Continúa con tus hábitos.' : 'Empieza a construir mejores hábitos.'}</p></div>
      {mode === 'signUp' && <label className="block text-sm text-gray-300">Nombre<input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-white" autoComplete="name" /></label>}
      <label className="block text-sm text-gray-300">Correo<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-white" autoComplete="email" /></label>
      <label className="block text-sm text-gray-300">Contraseña<input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-white" autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} /></label>
      {message && <p className="rounded-lg bg-gray-800 p-3 text-sm text-amber-300">{message}</p>}
      <button disabled={loading} className="w-full rounded-lg bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-500 disabled:opacity-50">{loading ? 'Procesando…' : mode === 'signIn' ? 'Entrar' : 'Registrarme'}</button>
    </form>
  );
}

export function SignIn({ afterSignInUrl = '/dashboard' }: AuthFormProps) { return <AuthForm mode="signIn" afterUrl={afterSignInUrl} />; }
export function SignUp({ afterSignUpUrl = '/dashboard' }: AuthFormProps) { return <AuthForm mode="signUp" afterUrl={afterSignUpUrl} />; }

export function UserButton(_props: { appearance?: unknown }) {
  void _props.appearance;
  const { user, signOut } = useAuth();
  const name = String(user?.user_metadata?.full_name || user?.email || 'Usuario');
  return <button type="button" onClick={() => void signOut()} title={`Cerrar sesión de ${name}`} className="group flex h-9 w-9 items-center justify-center rounded-full bg-gray-800 text-gray-200 ring-1 ring-white/15 hover:bg-red-950 hover:text-red-300"><UserRound className="h-5 w-5 group-hover:hidden" /><LogOut className="hidden h-4 w-4 group-hover:block" /></button>;
}
