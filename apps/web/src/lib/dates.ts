import type { DateRange, DateRangePreset } from "@life-dash/shared";

export interface CivilTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function parseTimeZone(value: string | undefined | null): string {
  if (!value) return "UTC";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return "UTC";
  }
}

export function zonedCivilTime(date: Date, timeZone: string): CivilTime {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((part) => [part.type, part.value])
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** UTC instant for a civil wall-clock time in `timeZone`. */
export function zonedDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const parts = zonedCivilTime(new Date(utcGuess), timeZone);
  const asIfUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return new Date(utcGuess - (asIfUtc - utcGuess));
}

export function startOfZonedDay(date: Date, timeZone: string): Date {
  const p = zonedCivilTime(date, timeZone);
  return zonedDate(p.year, p.month, p.day, 0, 0, 0, timeZone);
}

export function endOfZonedDay(date: Date, timeZone: string): Date {
  const p = zonedCivilTime(date, timeZone);
  return zonedDate(p.year, p.month, p.day, 23, 59, 59, timeZone);
}

export function addZonedDays(
  date: Date,
  days: number,
  timeZone: string
): Date {
  const p = zonedCivilTime(date, timeZone);
  const civil = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return zonedDate(
    civil.getUTCFullYear(),
    civil.getUTCMonth() + 1,
    civil.getUTCDate(),
    p.hour,
    p.minute,
    p.second,
    timeZone
  );
}

function startOfZonedWeek(date: Date, timeZone: string): Date {
  const start = startOfZonedDay(date, timeZone);
  const p = zonedCivilTime(start, timeZone);
  const weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  return addZonedDays(start, mondayOffset, timeZone);
}

function endOfZonedWeek(date: Date, timeZone: string): Date {
  return endOfZonedDay(
    addZonedDays(startOfZonedWeek(date, timeZone), 6, timeZone),
    timeZone
  );
}

function startOfZonedMonth(date: Date, timeZone: string): Date {
  const p = zonedCivilTime(date, timeZone);
  return zonedDate(p.year, p.month, 1, 0, 0, 0, timeZone);
}

function endOfZonedMonth(date: Date, timeZone: string): Date {
  const p = zonedCivilTime(date, timeZone);
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  return zonedDate(p.year, p.month, lastDay, 23, 59, 59, timeZone);
}

export function resolveDateRange(
  preset: DateRangePreset,
  customStart?: Date,
  customEnd?: Date,
  now = new Date(),
  timeZone = "UTC"
): DateRange {
  switch (preset) {
    case "today":
      return {
        start: startOfZonedDay(now, timeZone),
        end: endOfZonedDay(now, timeZone),
        preset,
      };
    case "yesterday": {
      const y = addZonedDays(now, -1, timeZone);
      return {
        start: startOfZonedDay(y, timeZone),
        end: endOfZonedDay(y, timeZone),
        preset,
      };
    }
    case "this_week":
      return {
        start: startOfZonedWeek(now, timeZone),
        end: endOfZonedWeek(now, timeZone),
        preset,
      };
    case "last_week": {
      const ref = addZonedDays(now, -7, timeZone);
      return {
        start: startOfZonedWeek(ref, timeZone),
        end: endOfZonedWeek(ref, timeZone),
        preset,
      };
    }
    case "this_month":
      return {
        start: startOfZonedMonth(now, timeZone),
        end: endOfZonedMonth(now, timeZone),
        preset,
      };
    case "last_month": {
      const p = zonedCivilTime(now, timeZone);
      const ref = zonedDate(p.year, p.month, 1, 12, 0, 0, timeZone);
      const prev = addZonedDays(ref, -1, timeZone);
      return {
        start: startOfZonedMonth(prev, timeZone),
        end: endOfZonedMonth(prev, timeZone),
        preset,
      };
    }
    case "custom":
      return {
        start: customStart
          ? startOfZonedDay(customStart, timeZone)
          : startOfZonedDay(addZonedDays(now, -7, timeZone), timeZone),
        end: customEnd
          ? endOfZonedDay(customEnd, timeZone)
          : endOfZonedDay(now, timeZone),
        preset,
      };
    default:
      return {
        start: startOfZonedDay(now, timeZone),
        end: endOfZonedDay(now, timeZone),
        preset: "today",
      };
  }
}

/** Previous period of equal length for comparison. */
export function previousPeriod(range: DateRange): DateRange {
  const ms = range.end.getTime() - range.start.getTime();
  const end = new Date(range.start.getTime() - 1);
  const start = new Date(end.getTime() - ms);
  return { start, end };
}

export function formatDateLabel(date: Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatTimeLabel(date: Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatDayKey(date: Date, timeZone = "UTC"): string {
  const p = zonedCivilTime(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function hourKey(date: Date, timeZone = "UTC"): string {
  return String(zonedCivilTime(date, timeZone).hour).padStart(2, "0");
}

export function daysInRange(
  start: Date,
  end: Date,
  timeZone = "UTC"
): string[] {
  const days: string[] = [];
  let cursor = startOfZonedDay(start, timeZone);
  const lastKey = formatDayKey(end, timeZone);
  for (let i = 0; i < 400; i++) {
    const key = formatDayKey(cursor, timeZone);
    days.push(key);
    if (key === lastKey) break;
    cursor = addZonedDays(cursor, 1, timeZone);
  }
  return days;
}

export function utcDateFromDayKey(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00.000Z`);
}

export const PRESET_LABELS: Record<DateRangePreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  this_week: "This Week",
  last_week: "Last Week",
  this_month: "This Month",
  last_month: "Last Month",
  custom: "Custom",
};
