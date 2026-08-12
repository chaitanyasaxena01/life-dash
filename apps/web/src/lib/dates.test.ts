import { describe, it, expect } from "vitest";
import {
  daysInRange,
  formatDayKey,
  hourKey,
  parseTimeZone,
  previousPeriod,
  resolveDateRange,
  zonedCivilTime,
} from "./dates";

describe("parseTimeZone", () => {
  it("accepts IANA time zones", () => {
    expect(parseTimeZone("Asia/Kolkata")).toBe("Asia/Kolkata");
    expect(parseTimeZone("America/New_York")).toBe("America/New_York");
  });

  it("falls back to UTC for missing or invalid values", () => {
    expect(parseTimeZone(undefined)).toBe("UTC");
    expect(parseTimeZone("Not/AZone")).toBe("UTC");
  });
});

describe("formatDayKey / hourKey", () => {
  it("buckets UTC instants into the given time zone calendar day", () => {
    // 2026-08-05 20:30 UTC = 2026-08-06 02:00 in Asia/Kolkata (UTC+5:30)
    const instant = new Date("2026-08-05T20:30:00.000Z");
    expect(formatDayKey(instant, "UTC")).toBe("2026-08-05");
    expect(formatDayKey(instant, "Asia/Kolkata")).toBe("2026-08-06");
    expect(hourKey(instant, "UTC")).toBe("20");
    expect(hourKey(instant, "Asia/Kolkata")).toBe("02");
  });
});

describe("daysInRange", () => {
  it("lists inclusive calendar days in the time zone", () => {
    const start = new Date("2026-08-04T18:30:00.000Z"); // 2026-08-05 00:00 IST
    const end = new Date("2026-08-06T18:29:59.000Z"); // still 2026-08-06 IST
    const days = daysInRange(start, end, "Asia/Kolkata");
    expect(days[0]).toBe("2026-08-05");
    expect(days.at(-1)).toBe("2026-08-06");
    expect(days.length).toBe(2);
  });
});

describe("resolveDateRange", () => {
  it("resolves today to the civil day in the user time zone", () => {
    const now = new Date("2026-08-05T20:30:00.000Z");
    const range = resolveDateRange("today", undefined, undefined, now, "Asia/Kolkata");
    expect(formatDayKey(range.start, "Asia/Kolkata")).toBe("2026-08-06");
    expect(formatDayKey(range.end, "Asia/Kolkata")).toBe("2026-08-06");
    const startParts = zonedCivilTime(range.start, "Asia/Kolkata");
    const endParts = zonedCivilTime(range.end, "Asia/Kolkata");
    expect(startParts.hour).toBe(0);
    expect(endParts.hour).toBe(23);
  });

  it("resolves this_week as Monday–Sunday in the user time zone", () => {
    // Wednesday 2026-08-05 20:30 UTC = Thursday Aug 6 IST
    const now = new Date("2026-08-05T20:30:00.000Z");
    const range = resolveDateRange(
      "this_week",
      undefined,
      undefined,
      now,
      "Asia/Kolkata"
    );
    expect(formatDayKey(range.start, "Asia/Kolkata")).toBe("2026-08-03");
    expect(formatDayKey(range.end, "Asia/Kolkata")).toBe("2026-08-09");
  });
});

describe("previousPeriod", () => {
  it("returns an equal-length window immediately before the range", () => {
    const range = {
      start: new Date("2026-08-04T00:00:00.000Z"),
      end: new Date("2026-08-10T23:59:59.000Z"),
    };
    const prev = previousPeriod(range);
    expect(prev.end.getTime()).toBe(range.start.getTime() - 1);
    expect(prev.end.getTime() - prev.start.getTime()).toBe(
      range.end.getTime() - range.start.getTime()
    );
  });
});
