import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface Consejo {
  id: string;
  tipo: 'motivacion' | 'mejora_habito' | 'nuevo_habito' | 'reto' | 'celebracion' | 'felicitacion' | 'ruptura_racha';
  titulo: string;
  contenido: string;
  leido: boolean;
  generado_en: string;
}

type AccionInteraccion = 'visto' | 'archivado' | 'seguido' | 'ignorado';
export type CoachPeriod = 'today' | 'yesterday';
type AdviceRow = {
  id: string;
  position: number;
  category: Consejo['tipo'] | null;
  title: string;
  content: string;
  helpful: boolean | null;
  created_at: string;
};

const mapAdvice = (row: AdviceRow): Consejo => ({
  id: row.id,
  tipo: row.category || 'motivacion',
  titulo: row.title,
  contenido: row.content,
  leido: Boolean(row.helpful),
  generado_en: row.created_at,
});

export const useCoachIA = () => {
  const [consejos, setConsejos] = useState<Consejo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fecha, setFecha] = useState('');
  const [periodo, setPeriodo] = useState<CoachPeriod>('today');
  const requestInFlight = useRef(false);

  const fetchConsejoDiario = useCallback(async (period: CoachPeriod = 'today', force = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('ai-assistant', {
        body: { action: 'daily_advice', force, period },
      });
      if (invokeError) {
        const response = (invokeError as { context?: Response }).context;
        const payload = response
          ? await response.json().catch(() => null) as { error?: string } | null
          : null;
        throw new Error(payload?.error || invokeError.message);
      }
      const rows = (data?.advices ?? (data?.advice ? [data.advice] : [])) as AdviceRow[];
      if (!rows.length && period === 'today') throw new Error(data?.error || 'La IA no devolvió consejos');
      setConsejos([...rows].sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)).map(mapAdvice));
      setFecha(String(data.date ?? ''));
      setPeriodo(period);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar el consejo');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchConsejoDiario('today'); }, [fetchConsejoDiario]);

  const registrarInteraccion = async (idConsejo: string, accion: AccionInteraccion) => {
    const { error: updateError } = await supabase
      .from('coach_advice')
      .update({ helpful: accion === 'seguido' ? true : accion === 'ignorado' ? false : null })
      .eq('id', idConsejo);
    if (updateError) return false;
    if (accion === 'visto') {
      setConsejos((items) => items.map((item) => item.id === idConsejo ? { ...item, leido: true } : item));
    }
    return true;
  };

  return {
    consejos,
    loading,
    error,
    fecha,
    periodo,
    registrarInteraccion,
    verConsejosHoy: () => fetchConsejoDiario('today'),
    verConsejosAyer: () => fetchConsejoDiario('yesterday'),
    recargarConsejos: () => fetchConsejoDiario('today', true),
    actualizarConsejos: async () => { await fetchConsejoDiario('today', true); return true; },
  };
};
