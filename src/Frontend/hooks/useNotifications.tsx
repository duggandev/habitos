import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { supabase } from '../../lib/supabase';

function applicationServerKey(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const decoded = atob(padded);
  const buffer = new ArrayBuffer(decoded.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < decoded.length; index += 1) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return buffer;
}

async function invokeNotificationFunction<T>(
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('habit-notifications', { body });
  if (error) throw error;
  if (!data) throw new Error('El servidor no devolvió una respuesta');
  return data;
}

export const useNotifications = () => {
  const { userId } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied',
  );
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadStatus = async () => {
      setLoading(true);
      setError(null);
      try {
        if (!userId || !('serviceWorker' in navigator) || !('PushManager' in window)) {
          if (active) setRemindersEnabled(false);
          return;
        }

        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          if (active) setRemindersEnabled(false);
          return;
        }

        const status = await invokeNotificationFunction<{ enabled: boolean }>({
          action: 'status',
          endpoint: subscription.endpoint,
        });
        if (active) setRemindersEnabled(status.enabled);
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'No se pudo consultar el estado de las notificaciones');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadStatus();
    return () => {
      active = false;
    };
  }, [userId]);

  const toggleReminders = useCallback(async (enabled: boolean): Promise<void> => {
    setSaving(true);
    setError(null);
    try {
      if (!userId) throw new Error('Debes iniciar sesión para configurar notificaciones');
      if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Este navegador no es compatible con notificaciones push');
      }

      if (enabled) {
        const nextPermission = Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
        setPermission(nextPermission);
        if (nextPermission !== 'granted') {
          throw new Error('Necesitas permitir las notificaciones del navegador');
        }

        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          const { publicKey } = await invokeNotificationFunction<{ publicKey: string }>({
            action: 'public_key',
          });
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: applicationServerKey(publicKey),
          });
        }

        const data = subscription.toJSON();
        if (!data.endpoint || !data.keys?.p256dh || !data.keys.auth) {
          throw new Error('El navegador devolvió una suscripción push incompleta');
        }
        await invokeNotificationFunction({
          action: 'subscribe',
          subscription: {
            endpoint: data.endpoint,
            keys: { p256dh: data.keys.p256dh, auth: data.keys.auth },
          },
        });
        setRemindersEnabled(true);
        return;
      }

      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await invokeNotificationFunction({
            action: 'unsubscribe',
            endpoint: subscription.endpoint,
          });
          await subscription.unsubscribe();
        }
      }
      setRemindersEnabled(false);
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : 'No se pudo actualizar el recordatorio');
    } finally {
      setSaving(false);
    }
  }, [userId]);

  return {
    permission,
    remindersEnabled,
    loading,
    saving,
    error,
    toggleReminders,
  };
};
