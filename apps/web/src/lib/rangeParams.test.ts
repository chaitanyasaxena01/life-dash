import { describe, it, expect } from "vitest";
import { parseRangePreset, parseTzParam } from "./rangeParams";

describe("parseRangePreset", () => {
  it("accepts known presets and defaults to this_week", () => {
    expect(parseRangePreset("today")).toBe("today");
    expect(parseRangePreset("nope")).toBe("this_week");
    expect(parseRangePreset(undefined)).toBe("this_week");
  });
});

describe("parseTzParam", () => {
  it("validates IANA zones from the query string", () => {
    expect(parseTzParam("Asia/Kolkata")).toBe("Asia/Kolkata");
    expect(parseTzParam(["America/New_York"])).toBe("America/New_York");
    expect(parseTzParam("nope")).toBe("UTC");
  });
});
