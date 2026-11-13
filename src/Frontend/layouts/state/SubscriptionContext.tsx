import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/Frontend/auth/AuthContext';
import { PlanControl } from '../../../Backend/Controlador/PlanControl';

export interface Plan {
  id: string;
  codigo: string;
  nombre: string;
  precio_centavos: number;
  moneda: string;
  max_habitos: number | null;
  permite_grupos: boolean;
  reportes_avanzados: boolean;
  acceso_coach: boolean;
}

interface Subscription {
  id: string;
  plan: Plan;
  estado: string;
  ciclo: string;
  es_actual: boolean;
  periodo_inicio: string;
  periodo_fin: string;
  origen: 'direct' | 'partner' | 'coupon' | 'admin';
  socio: {
    id: string;
    nombre: string;
    slug: string;
    logo_url: string | null;
  } | null;
}

interface SubscriptionContextType {
  subscription: Subscription | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }
  return context;
};

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const getToken = auth.getToken;

  const planControl = useMemo(() => new PlanControl(), []);

  const fetchSubscription = useCallback(async () => {
    if (!auth.isLoaded || !auth.isSignedIn) return;
    try {
      setIsLoading(true);
      setError(null);
      
      const token = await getToken();
      if (!token) {
        throw new Error('No hay token de autenticación');
      }
      
      const data = await planControl.obtenerSuscripcionActual(token);

      setSubscription(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [auth.isLoaded, auth.isSignedIn, getToken, planControl]);

  // Efecto para cargar los datos iniciales
  useEffect(() => {
    void fetchSubscription();
  }, [fetchSubscription]);

  if (!auth.isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return (
    <SubscriptionContext.Provider value={{
      subscription,
      isLoading,
      error,
      refetch: fetchSubscription
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
};
