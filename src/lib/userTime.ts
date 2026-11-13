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
