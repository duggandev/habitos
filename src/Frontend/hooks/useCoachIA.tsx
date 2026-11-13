import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/Frontend/auth/AuthContext';
import { getHabitStatsData } from '@/lib/analytics';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';
import { habitDateKey, normalizeTimeSettings } from '@/lib/userTime';

export interface Consejo { id: string; tipo: 'motivacion' | 'mejora_habito' | 'reto' | 'celebracion' | 'felicitacion' | 'ruptura_racha'; titulo: string; contenido: string; leido: boolean; generado_en: string }
type AccionInteraccion = 'visto' | 'archivado' | 'seguido' | 'ignorado';
type AdviceRow = { id: string; category: Consejo['tipo'] | null; title: string; content: string; helpful: boolean | null; created_at: string };

const mapAdvice = (row: AdviceRow): Consejo => ({ id: row.id, tipo: row.category || 'motivacion', titulo: row.title, contenido: row.content, leido: Boolean(row.helpful), generado_en: row.created_at });

export const useCoachIA = () => {
  const { getToken } = useAuth(); const [consejos, setConsejos] = useState<Consejo[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [fecha, setFecha] = useState('');

  const fetchConsejoDiario = useCallback(async (force = false) => {
    setLoading(true); setError(null);
    try {
      const token = await getToken(); if (!token) throw new Error('No hay sesión'); const userId = await requireUserId();
      const profile = await supabase.from('profiles').select('timezone,day_cutoff_hour').eq('id', userId).single(); throwIfError(profile.error);
      const today = habitDateKey(new Date(), normalizeTimeSettings(profile.data?.timezone, profile.data?.day_cutoff_hour));
      if (force) await supabase.from('coach_advice').delete().eq('user_id', userId).eq('advice_date', today);
      const currentAdvice = await supabase.from('coach_advice').select('*').eq('user_id', userId).eq('advice_date', today);
      throwIfError(currentAdvice.error);
      let data = currentAdvice.data;
      if (!data?.length) {
        const stats = await getHabitStatsData(); const active = stats.resumen_general.habitos_activos_con_racha; const total = stats.resumen_general.total_habitos;
        const content = total === 0 ? 'Comienza con un hábito pequeño que puedas repetir hoy. La constancia importa más que la intensidad.' : active > 0 ? `Tienes ${active} hábito${active === 1 ? '' : 's'} con una racha activa. Protege ese progreso completando hoy una acción breve.` : 'El progreso se reinicia con una sola acción. Elige hoy el hábito más sencillo y vuelve a empezar.';
        const advice = { user_id: userId, advice_date: today, title: active > 0 ? 'Mantén tu impulso' : 'Un paso hoy', content, category: active > 0 ? 'felicitacion' : 'motivacion' };
        const inserted = await supabase.from('coach_advice').upsert(advice, { onConflict: 'user_id,advice_date', ignoreDuplicates: true }).select();
        throwIfError(inserted.error);
        if (inserted.data?.length) {
          data = inserted.data;
        } else {
          const existing = await supabase.from('coach_advice').select('*').eq('user_id', userId).eq('advice_date', today);
          throwIfError(existing.error);
          data = existing.data;
        }
      }
      setConsejos((data ?? []).map(mapAdvice)); setFecha(today);
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al generar el consejo'); }
    finally { setLoading(false); }
  }, [getToken]);

  useEffect(() => { void fetchConsejoDiario(); }, [fetchConsejoDiario]);

  const registrarInteraccion = async (idConsejo: string, accion: AccionInteraccion) => { const { error: updateError } = await supabase.from('coach_advice').update({ helpful: accion === 'seguido' ? true : accion === 'ignorado' ? false : null }).eq('id', idConsejo); if (updateError) return false; if (accion === 'visto') setConsejos((items) => items.map((item) => item.id === idConsejo ? { ...item, leido: true } : item)); return true; };
  return { consejos, loading, error, fecha, registrarInteraccion, recargarConsejos: () => fetchConsejoDiario(), actualizarConsejos: async () => { await fetchConsejoDiario(true); return true; } };
};
