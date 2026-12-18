import { requireUserId, supabase, throwIfError } from './supabase';
import { addDaysToDateKey, daysBetweenDateKeys, formatUserInstant, habitDateKey, normalizeTimeSettings, type UserTimeSettings } from './userTime';

type Entry = { id: string; user_id: string; status: 'exito' | 'fallo'; comment: string | null; entry_date: string; created_at: string };
type Habit = { id: string; title: string; kind: 'hacer' | 'dejar'; archived: boolean; group_id: string | null; created_at: string; groups?: { id: string; name: string } | null; habit_entries: Entry[] };

export interface HabitReportData {
  rango: { inicio: string; fin: string; etiqueta: string };
  resumen: {
    total_habitos: number;
    habitos_con_actividad: number;
    total_registros: number;
    total_exitos: number;
    total_fallos: number;
    tasa_exito: number;
    mejor_racha: number;
  };
  actividad_diaria: Array<{ fecha: string; exitos: number; fallos: number }>;
  habitos: Array<{
    id: string;
    titulo: string;
    tipo: 'hacer' | 'dejar';
    es_grupal: boolean;
    grupo?: string;
    total_registros: number;
    total_exitos: number;
    total_fallos: number;
    tasa_exito: number;
    racha_actual: number;
    mejor_racha: number;
  }>;
}

function streak(entries: Entry[], today: string) {
  const dates = new Set(entries.filter((e) => e.status === 'exito').map((e) => e.entry_date)); let actual = 0; let cursor = today;
  while (dates.has(cursor)) { actual++; cursor = addDaysToDateKey(cursor, -1); }
  let mejor = 0; let run = 0; let previous = 0; for (const value of [...dates].sort()) { const time = new Date(`${value}T00:00:00Z`).getTime(); run = previous && (time - previous) / 86400000 === 1 ? run + 1 : 1; mejor = Math.max(mejor, run); previous = time; }
  return { actual, mejor };
}

async function load(): Promise<{ habits: Habit[]; userId: string; settings: UserTimeSettings }> {
  const userId = await requireUserId();
  const [{ data, error }, { data: profile, error: profileError }] = await Promise.all([
    supabase.from('habits').select('*, groups(id,name), habit_entries(id,user_id,status,comment,entry_date,created_at)').order('created_at', { ascending: false }),
    supabase.from('profiles').select('timezone,day_cutoff_hour').eq('id', userId).single(),
  ]); throwIfError(error); throwIfError(profileError);
  const settings = normalizeTimeSettings(profile?.timezone, profile?.day_cutoff_hour);
  return { userId, settings, habits: ((data ?? []) as Habit[]).map((habit) => ({ ...habit, habit_entries: (habit.habit_entries ?? []).filter((entry) => entry.user_id === userId).map((entry) => ({ ...entry, entry_date: habitDateKey(entry.created_at, settings) })) })) };
}

export async function getHabitStatsData() {
  const { habits, settings } = await load(); const today = habitDateKey(new Date(), settings); let totalSuccess = 0; let totalFail = 0;
  const mapped = habits.map((habit) => { const entries = [...habit.habit_entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date)); const successes = entries.filter((e) => e.status === 'exito').length; totalSuccess += successes; totalFail += entries.length - successes; return { id: habit.id, titulo: habit.title, tipo: habit.kind, archivado: habit.archived, es_grupal: Boolean(habit.group_id), grupo: habit.groups ? { id: habit.groups.id, nombre: habit.groups.name } : undefined, estadisticas: { tasa_exito: entries.length ? Math.round(successes / entries.length * 100) : 0, total_exitos: successes, total_fallos: entries.length - successes, total_registros: entries.length }, rachas: streak(entries, today), registros_recientes: entries.slice(0, 20).map((e) => ({ id: e.id, estado: e.status, fecha: e.entry_date, comentario: e.comment ?? undefined })) }; });
  const total = totalSuccess + totalFail; return { habitos: mapped, resumen_general: { total_habitos: mapped.length, habitos_activos_con_racha: mapped.filter((h) => h.rachas.actual > 0).length, estadisticas: { total_registros: total, total_exitos: totalSuccess, total_fallos: totalFail, tasa_exito_promedio: total ? Math.round(totalSuccess / total * 100) : 0 } } };
}

export async function getHabitReportData(
  startDate?: string,
  endDate?: string,
  rangeLabel = 'Todo el historial',
): Promise<HabitReportData> {
  const { habits, settings } = await load();
  const today = habitDateKey(new Date(), settings);
  const allEntries = habits.flatMap((habit) => habit.habit_entries);
  const firstEntry = [...allEntries].sort((a, b) => a.entry_date.localeCompare(b.entry_date))[0]?.entry_date;
  const rangeStart = startDate ?? firstEntry ?? today;
  const rangeEnd = endDate ?? today;
  const inRange = (entry: Entry) => entry.entry_date >= rangeStart && entry.entry_date <= rangeEnd;

  let totalSuccess = 0;
  let totalFail = 0;
  let bestStreak = 0;

  const mappedHabits = habits
    .filter((habit) => !habit.archived)
    .map((habit) => {
      const entries = habit.habit_entries.filter(inRange);
      const successes = entries.filter((entry) => entry.status === 'exito').length;
      const failures = entries.length - successes;
      const streaks = streak(habit.habit_entries, today);
      totalSuccess += successes;
      totalFail += failures;
      bestStreak = Math.max(bestStreak, streaks.mejor);

      return {
        id: habit.id,
        titulo: habit.title,
        tipo: habit.kind,
        es_grupal: Boolean(habit.group_id),
        grupo: habit.groups?.name,
        total_registros: entries.length,
        total_exitos: successes,
        total_fallos: failures,
        tasa_exito: entries.length ? Math.round((successes / entries.length) * 100) : 0,
        racha_actual: streaks.actual,
        mejor_racha: streaks.mejor,
      };
    })
    .sort((a, b) => b.tasa_exito - a.tasa_exito || b.total_registros - a.total_registros);

  const dailyTotals = new Map<string, { exitos: number; fallos: number }>();
  allEntries.filter(inRange).forEach((entry) => {
    const current = dailyTotals.get(entry.entry_date) ?? { exitos: 0, fallos: 0 };
    if (entry.status === 'exito') current.exitos += 1;
    else current.fallos += 1;
    dailyTotals.set(entry.entry_date, current);
  });

  const activity: HabitReportData['actividad_diaria'] = [];
  let cursor = rangeStart;
  while (cursor <= rangeEnd) {
    const key = cursor;
    activity.push({ fecha: key, ...(dailyTotals.get(key) ?? { exitos: 0, fallos: 0 }) });
    cursor = addDaysToDateKey(cursor, 1);
  }

  const totalRecords = totalSuccess + totalFail;
  return {
    rango: { inicio: rangeStart, fin: rangeEnd, etiqueta: rangeLabel },
    resumen: {
      total_habitos: mappedHabits.length,
      habitos_con_actividad: mappedHabits.filter((habit) => habit.total_registros > 0).length,
      total_registros: totalRecords,
      total_exitos: totalSuccess,
      total_fallos: totalFail,
      tasa_exito: totalRecords ? Math.round((totalSuccess / totalRecords) * 100) : 0,
      mejor_racha: bestStreak,
    },
    actividad_diaria: activity,
    habitos: mappedHabits,
  };
}

export async function getDashboardData() {
  const { habits, settings } = await load(); const today = habitDateKey(new Date(), settings);
  const mapped = habits.filter((h) => !h.archived).map((habit) => { const entries = [...habit.habit_entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at)); const latest = entries[0]; const todayEntry = entries.find((e) => e.entry_date === today); const successes = entries.filter((e) => e.status === 'exito').length; return { id: habit.id, titulo: habit.title, tipo: habit.kind, es_grupal: Boolean(habit.group_id), rachas: streak(entries, today), ultimo_registro: latest ? { hora: formatUserInstant(latest.created_at, settings), fecha: latest.entry_date, instante: latest.created_at, estado: latest.status, comentario: latest.comment ?? '', dias_desde_ultimo: daysBetweenDateKeys(latest.entry_date, today) } : { hora: '', fecha: '', instante: '', estado: '', comentario: '', dias_desde_ultimo: 0 }, estadisticas: { total_registros: entries.length, total_exitos: successes, total_fallos: entries.length - successes, tasa_exito: entries.length ? Math.round(successes / entries.length * 100) : 0 }, registro_hoy: { completado: Boolean(todayEntry), estado: todayEntry?.status ?? '', comentario: todayEntry?.comment ?? '', puede_registrar: !todayEntry, fecha_local_usuario: today }, fecha_creacion: habit.created_at }; });
  return { habitos: mapped, resumen: { total_habitos: mapped.length, habitos_con_racha_activa: mapped.filter((h) => h.rachas.actual > 0).length, habitos_registrados_hoy: mapped.filter((h) => h.registro_hoy.completado).length, fecha_local_usuario: today } };
}

export async function getWeeklyProgressData() {
  const { habits, settings } = await load(); const today = habitDateKey(new Date(), settings); const day = new Date(`${today}T00:00:00Z`).getUTCDay(); const monday = addDaysToDateKey(today, -((day + 6) % 7)); const names = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  const days = Array.from({ length: 7 }, (_, index) => { const key = addDaysToDateKey(monday, index); const entries = habits.flatMap((h) => h.habit_entries).filter((e) => e.entry_date === key); const successes = entries.filter((e) => e.status === 'exito').length; return { fecha: key, dia_semana: names[index], exitos: successes, fallos: entries.length - successes, pendientes: Math.max(0, habits.length - entries.length), total: habits.length, es_hoy: key === today }; });
  return { semana_actual: { fecha_inicio: days[0].fecha, fecha_fin: days[6].fecha, dias: days } };
}

export async function getHeatmapData() {
  const { habits, settings } = await load();
  const end = habitDateKey(new Date(), settings);
  const start = addDaysToDateKey(end, -364);
  const startDayOfWeek = new Date(`${start}T00:00:00Z`).getUTCDay();
  const gridStart = addDaysToDateKey(start, -startDayOfWeek);
  const byDate = new Map<string, number>();
  habits.flatMap((h) => h.habit_entries).filter((e) => e.status === 'exito').forEach((e) => {
    byDate.set(e.entry_date, (byDate.get(e.entry_date) ?? 0) + 1);
  });

  const weeks = Array.from({ length: 53 }, (_, weekIndex) => ({
    week_index: weekIndex,
    days: Array.from({ length: 7 }, (_, dayIndex) => {
      const key = addDaysToDateKey(gridStart, weekIndex * 7 + dayIndex);
      const inRange = key >= start && key <= end;
      return {
        date: key,
        day_of_week: dayIndex,
        value: String(inRange ? byDate.get(key) ?? 0 : 0),
        in_range: inRange,
      };
    }),
  }));
  const valuesInRange = [...byDate.entries()].filter(([key]) => key >= start && key <= end);
  const total = valuesInRange.reduce((sum, [, value]) => sum + value, 0);
  const active = valuesInRange.filter(([, value]) => value > 0).length;
  const bestDate = [...valuesInRange].sort((a, b) => b[1] - a[1])[0]?.[0];
  const bestDay = bestDate ? String(new Date(`${bestDate}T00:00:00Z`).getUTCDay()) : '';

  return {
    estadisticas: {
      dias_con_actividad: active,
      mejor_dia: bestDay,
      porcentaje_actividad: active / 365,
      promedio_diario: (total / 365).toFixed(1),
      total_dias: 365,
      total_exitos: String(total),
    },
    heatmap: weeks,
    periodo_semanas: 53,
    rango_fechas: { inicio: start, fin: end },
  };
}
