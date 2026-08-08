import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subDays,
  subWeeks,
  subMonths,
  format,
  eachDayOfInterval,
} from "date-fns";
import type { DateRange, DateRangePreset } from "@life-dash/shared";

export function resolveDateRange(
  preset: DateRangePreset,
  customStart?: Date,
  customEnd?: Date,
  now = new Date()
): DateRange {
  switch (preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now), preset };
    case "yesterday": {
      const y = subDays(now, 1);
      return { start: startOfDay(y), end: endOfDay(y), preset };
    }
    case "this_week":
      return {
        start: startOfWeek(now, { weekStartsOn: 1 }),
        end: endOfWeek(now, { weekStartsOn: 1 }),
        preset,
      };
    case "last_week": {
      const ref = subWeeks(now, 1);
      return {
        start: startOfWeek(ref, { weekStartsOn: 1 }),
        end: endOfWeek(ref, { weekStartsOn: 1 }),
        preset,
      };
    }
    case "this_month":
      return {
        start: startOfMonth(now),
        end: endOfMonth(now),
        preset,
      };
    case "last_month": {
      const ref = subMonths(now, 1);
      return {
        start: startOfMonth(ref),
        end: endOfMonth(ref),
        preset,
      };
    }
    case "custom":
      return {
        start: customStart ? startOfDay(customStart) : startOfDay(subDays(now, 7)),
        end: customEnd ? endOfDay(customEnd) : endOfDay(now),
        preset,
      };
    default:
      return { start: startOfDay(now), end: endOfDay(now), preset: "today" };
  }
}

/** Previous period of equal length for comparison. */
export function previousPeriod(range: DateRange): DateRange {
  const ms = range.end.getTime() - range.start.getTime();
  const end = new Date(range.start.getTime() - 1);
  const start = new Date(end.getTime() - ms);
  return { start, end };
}

export function formatDateLabel(date: Date): string {
  return format(date, "MMM d, yyyy");
}

export function formatTimeLabel(date: Date): string {
  return format(date, "HH:mm");
}

export function formatDayKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function daysInRange(start: Date, end: Date): string[] {
  return eachDayOfInterval({ start, end }).map((d) => formatDayKey(d));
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
