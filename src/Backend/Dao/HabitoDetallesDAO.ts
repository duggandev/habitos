import { HabitoDetallesDTO } from '../Dto/HabitoDetallesDTO';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';
import { addDaysToDateKey, daysBetweenDateKeys, formatUserInstant, habitDateKey, normalizeTimeSettings, userDateKey } from '@/lib/userTime';

export class HabitoDetallesDAO {
  async obtenerDetalles(habitId: string, token: string): Promise<HabitoDetallesDTO> {
    if (!token) throw new Error('Token requerido'); const userId = await requireUserId();
    const [{ data: habit, error }, { data: profile, error: profileError }] = await Promise.all([
      supabase.from('habits').select('*, habit_entries(*)').eq('id', habitId).single(),
      supabase.from('profiles').select('timezone,day_cutoff_hour').eq('id', userId).single(),
    ]); throwIfError(error); throwIfError(profileError);
    const settings = normalizeTimeSettings(profile?.timezone, profile?.day_cutoff_hour);
    const entries = (habit.habit_entries ?? []).filter((entry: any) => entry.user_id === userId).map((entry: any) => ({ ...entry, entry_date: habitDateKey(entry.created_at, settings) })).sort((a: any, b: any) => b.entry_date.localeCompare(a.entry_date)); const today = habitDateKey(new Date(), settings); const todayEntry = entries.find((entry: any) => entry.entry_date === today); const successes = entries.filter((entry: any) => entry.status === 'exito').length;
    const successDates = new Set<string>(entries.filter((entry: any) => entry.status === 'exito').map((entry: any) => entry.entry_date)); let current = 0; let cursor = today; while (successDates.has(cursor)) { current++; cursor = addDaysToDateKey(cursor, -1); }
    let best = 0; let run = 0; let previous = 0; for (const date of [...successDates].sort()) { const value = new Date(`${date}T00:00:00Z`).getTime(); run = previous && (value - previous) / 86400000 === 1 ? run + 1 : 1; best = Math.max(best, run); previous = value; }
    const created = new Date(habit.created_at); const first = entries[entries.length - 1];
    return { id: habit.id, titulo: habit.title, tipo: habit.kind, archivado: habit.archived, es_grupal: Boolean(habit.group_id), fecha_creacion: { fecha: userDateKey(habit.created_at, settings), hora: formatUserInstant(habit.created_at, settings) }, dias_desde_creacion: Math.floor((Date.now() - created.getTime()) / 86400000), rachas: { actual: current, mejor: best }, estadisticas: { total_registros: entries.length, total_exitos: successes, total_fallos: entries.length - successes, tasa_exito: entries.length ? Math.round(successes / entries.length * 100) : 0, promedio_semanal: entries.length ? Math.round(entries.length / Math.max(1, (Date.now() - created.getTime()) / 604800000) * 10) / 10 : 0, primer_registro: { fecha: first?.entry_date ?? '', hora: first ? formatUserInstant(first.created_at, settings) : '' }, dias_desde_primer_registro: first ? Math.floor((Date.now() - new Date(first.created_at).getTime()) / 86400000) : 0 }, registro_hoy: { completado: Boolean(todayEntry), estado: todayEntry?.status, comentario: todayEntry?.comment ?? undefined, puede_registrar: !todayEntry, fecha_local_usuario: today }, registros_recientes: entries.slice(0, 30).map((entry: any) => ({ id: entry.id, fecha: entry.entry_date, hora: formatUserInstant(entry.created_at, settings), estado: entry.status, comentario: entry.comment ?? undefined, dias_atras: daysBetweenDateKeys(entry.entry_date, today) })) };
  }
}
