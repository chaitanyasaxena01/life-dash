import { describe, it, expect } from "vitest";
import {
  computeActivityScore,
  computeDailyActivityScore,
} from "./activityScore";

describe("computeActivityScore", () => {
  it("returns 0 for empty activity", () => {
    expect(
      computeActivityScore({
        eventCount: 0,
        activeDays: 0,
        periodDays: 7,
        uniqueCategories: 0,
      })
    ).toBe(0);
  });

  it("caps at 100", () => {
    expect(
      computeActivityScore({
        eventCount: 100,
        activeDays: 30,
        periodDays: 30,
        uniqueCategories: 7,
      })
    ).toBe(100);
  });

  it("rewards volume, days, consistency, diversity", () => {
    const low = computeActivityScore({
      eventCount: 2,
      activeDays: 1,
      periodDays: 7,
      uniqueCategories: 1,
    });
    const high = computeActivityScore({
      eventCount: 20,
      activeDays: 5,
      periodDays: 7,
      uniqueCategories: 3,
    });
    expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThanOrEqual(100);
  });
});

describe("computeDailyActivityScore", () => {
  it("is within 0-100", () => {
    const score = computeDailyActivityScore(5, 2, 2);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});
