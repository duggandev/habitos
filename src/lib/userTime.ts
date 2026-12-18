import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz';

export interface UserTimeSettings {
  timeZone: string;
  dayCutoffHour: number;
}

export const DEFAULT_USER_TIME_SETTINGS: UserTimeSettings = {
  timeZone: 'UTC',
  dayCutoffHour: 0,
};

export function normalizeTimeSettings(
  timeZone?: string | null,
  dayCutoffHour?: number | null,
): UserTimeSettings {
  const candidate = timeZone || DEFAULT_USER_TIME_SETTINGS.timeZone;
  let validTimeZone = candidate;
  try {
    new Intl.DateTimeFormat('en', { timeZone: candidate }).format();
  } catch {
    validTimeZone = DEFAULT_USER_TIME_SETTINGS.timeZone;
  }

  return {
    timeZone: validTimeZone,
    dayCutoffHour: Math.min(23, Math.max(0, Math.trunc(dayCutoffHour ?? 0))),
  };
}

export function userDateKey(
  instant: Date | string = new Date(),
  settings: UserTimeSettings,
): string {
  return formatInTimeZone(new Date(instant), settings.timeZone, 'yyyy-MM-dd');
}

/** El día lógico se desplaza por la hora de cierre configurada. */
export function habitDateKey(
  instant: Date | string = new Date(),
  settings: UserTimeSettings,
): string {
  const local = toZonedTime(new Date(instant), settings.timeZone);
  const shiftedWallTime = new Date(Date.UTC(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    local.getHours() - settings.dayCutoffHour,
    local.getMinutes(),
    local.getSeconds(),
  ));
  return shiftedWallTime.toISOString().slice(0, 10);
}

export function formatUserInstant(
  instant: Date | string,
  settings: Pick<UserTimeSettings, 'timeZone'>,
  pattern = 'HH:mm:ss',
): string {
  return formatInTimeZone(new Date(instant), settings.timeZone, pattern);
}

export function userWallTimeToUtc(
  localDateTime: Date | string,
  timeZone: string,
): Date {
  return fromZonedTime(localDateTime, timeZone);
}

/** Devuelve el próximo instante UTC en el que cambia el día lógico del usuario. */
export function nextHabitDayBoundary(
  instant: Date | string = new Date(),
  settings: UserTimeSettings,
): Date {
  const now = new Date(instant);
  const cutoff = `${String(settings.dayCutoffHour).padStart(2, '0')}:00:00`;
  let localDate = userDateKey(now, settings);
  let boundary = fromZonedTime(`${localDate}T${cutoff}`, settings.timeZone);

  if (boundary.getTime() <= now.getTime()) {
    localDate = addDaysToDateKey(localDate, 1);
    boundary = fromZonedTime(`${localDate}T${cutoff}`, settings.timeZone);
  }

  return boundary;
}

export function addDaysToDateKey(dateKey: string, amount: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function daysBetweenDateKeys(earlier: string, later: string): number {
  const start = new Date(`${earlier}T00:00:00Z`).getTime();
  const end = new Date(`${later}T00:00:00Z`).getTime();
  return Math.floor((end - start) / 86_400_000);
}

type StreakEntry = {
  status: 'exito' | 'fallo';
  entry_date: string;
};

/**
 * Calcula rachas por días lógicos ya convertidos a la zona horaria del usuario.
 * Si hoy todavía no tiene registro, la racha de ayer sigue vigente: solo se
 * rompe al registrar un fallo hoy o cuando termina hoy sin un éxito.
 */
export function calculateHabitStreaks(entries: StreakEntry[], today: string) {
  const successDates = new Set(
    entries.filter((entry) => entry.status === 'exito').map((entry) => entry.entry_date),
  );
  const hasEntryToday = entries.some((entry) => entry.entry_date === today);

  let current = 0;
  let cursor = successDates.has(today)
    ? today
    : hasEntryToday
      ? null
      : addDaysToDateKey(today, -1);

  while (cursor && successDates.has(cursor)) {
    current += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of [...successDates].sort()) {
    run = previous && date === addDaysToDateKey(previous, 1) ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }

  return { actual: current, mejor: best };
}
