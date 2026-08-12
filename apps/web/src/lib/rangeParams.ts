import {
  DATE_RANGE_PRESETS,
  type DateRangePreset,
} from "@life-dash/shared";
import { parseTimeZone, resolveDateRange } from "@/lib/dates";

export type SearchParamValue = string | string[] | undefined;

function first(value: SearchParamValue): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseRangePreset(value: SearchParamValue): DateRangePreset {
  const raw = first(value);
  if (raw && (DATE_RANGE_PRESETS as readonly string[]).includes(raw)) {
    return raw as DateRangePreset;
  }
  return "this_week";
}

export function parseTzParam(value: SearchParamValue): string {
  return parseTimeZone(first(value));
}

export function rangeFromSearchParams(params: {
  range?: SearchParamValue;
  tz?: SearchParamValue;
  start?: SearchParamValue;
  end?: SearchParamValue;
}) {
  const preset = parseRangePreset(params.range);
  const timeZone = parseTzParam(params.tz);
  const startRaw = first(params.start);
  const endRaw = first(params.end);
  const range = resolveDateRange(
    preset,
    startRaw ? new Date(startRaw) : undefined,
    endRaw ? new Date(endRaw) : undefined,
    new Date(),
    timeZone
  );
  return { preset, timeZone, range };
}
