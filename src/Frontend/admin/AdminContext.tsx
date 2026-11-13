import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/Frontend/auth/AuthContext';
import { supabase } from '@/lib/supabase';

interface AdminContextValue {
  isAdmin: boolean;
  isLoading: boolean;
  error: string | null;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadAccess = async () => {
      if (!isLoaded) return;
      if (!isSignedIn || !userId) {
        if (active) {
          setIsAdmin(false);
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      const { data, error: accessError } = await supabase.rpc('is_app_admin');
      if (!active) return;

      if (accessError) {
        setIsAdmin(false);
        setError(accessError.message);
      } else {
        setIsAdmin(data === true);
        setError(null);
      }
      setIsLoading(false);
    };

    void loadAccess();
    return () => { active = false; };
  }, [isLoaded, isSignedIn, userId]);

  const value = useMemo(() => ({ isAdmin, isLoading, error }), [error, isAdmin, isLoading]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminAccess() {
  const context = useContext(AdminContext);
  if (!context) throw new Error('useAdminAccess debe usarse dentro de AdminProvider');
  return context;
}
