import { describe, it, expect } from "vitest";
import { hashSnapshot, stableStringify } from "./stableJson";

describe("stableStringify", () => {
  it("is independent of object key insertion order", () => {
    const a = stableStringify({ b: 1, a: 2, nested: { z: 1, y: 2 } });
    const b = stableStringify({ nested: { y: 2, z: 1 }, a: 2, b: 1 });
    expect(a).toBe(b);
  });

  it("stringifies arrays in order", () => {
    expect(stableStringify([2, 1])).not.toBe(stableStringify([1, 2]));
  });
});

describe("hashSnapshot", () => {
  it("returns the same hash for equivalent snapshots with shuffled keys", () => {
    const left = {
      totalEvents: 3,
      categoryBreakdown: { learning: 1, coding: 2 },
    };
    const right = {
      categoryBreakdown: { coding: 2, learning: 1 },
      totalEvents: 3,
    };
    expect(hashSnapshot(left)).toBe(hashSnapshot(right));
    expect(hashSnapshot(left)).toMatch(/^[a-f0-9]{16}$/);
  });
});
