import { useAuth } from '@/Frontend/auth/AuthContext';
import { useEffect, useMemo, useState } from 'react';
import { TimezoneDTO } from '../../Backend/Dto/AjustesDTO';
import { AjustesControl } from '../../Backend/Controlador/AjustesControl';

interface Settings { zona_horaria: string; idioma: string; cierre_dia_hora: number }

export const useSettings = () => {
  const { getToken } = useAuth(); const control = useMemo(() => new AjustesControl(), []);
  const [timezones, setTimezones] = useState<TimezoneDTO[]>([]); const [settings, setSettings] = useState<Settings>({ zona_horaria: 'America/Lima', idioma: 'es', cierre_dia_hora: 0 }); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [saving, setSaving] = useState(false);

  useEffect(() => { void (async () => { setLoading(true); setError(null); try { const token = await getToken(); if (!token) throw new Error('No hay sesión'); const [zones, profile] = await Promise.all([control.obtenerZonasHorarias(token), control.obtenerAjustesUsuario(token)]); setTimezones(zones); setSettings({ zona_horaria: profile.zona_horaria, idioma: profile.idioma, cierre_dia_hora: profile.cierre_dia_hora }); } catch (err) { setError(err instanceof Error ? err.message : 'Error desconocido'); } finally { setLoading(false); } })(); }, [control, getToken]);

  const updateSettings = async (values: Partial<Settings>) => { setSaving(true); setError(null); try { const token = await getToken(); if (!token) throw new Error('No hay sesión'); await control.actualizarAjustesUsuario(token, values); setSettings((current) => ({ ...current, ...values })); if (values.zona_horaria !== undefined || values.cierre_dia_hora !== undefined) { window.dispatchEvent(new Event('habitos:time-settings-changed')); } return true; } catch (err) { setError(err instanceof Error ? err.message : 'Error desconocido'); return false; } finally { setSaving(false); } };
  return { timezones, settings, loading, saving, error, updateSettings };
};
