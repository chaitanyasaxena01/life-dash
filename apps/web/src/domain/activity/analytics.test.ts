import { describe, it, expect } from "vitest";
import { buildAnalyticsSnapshot } from "./analytics";

describe("buildAnalyticsSnapshot", () => {
  const range = {
    start: new Date("2026-08-04T00:00:00Z"),
    end: new Date("2026-08-10T23:59:59Z"),
  };

  const events = [
    {
      startedAt: new Date("2026-08-05T10:00:00Z"),
      category: "coding",
      source: "github",
      type: "commit",
      metadata: { repository: "ai-workspace" },
      durationSeconds: null,
    },
    {
      startedAt: new Date("2026-08-05T11:00:00Z"),
      category: "coding",
      source: "github",
      type: "commit",
      metadata: { repository: "ai-workspace" },
      durationSeconds: null,
    },
    {
      startedAt: new Date("2026-08-06T14:00:00Z"),
      category: "learning",
      source: "manual",
      type: "manual",
      metadata: null,
      durationSeconds: 3600,
    },
  ];

  it("aggregates category and source breakdowns", () => {
    const snap = buildAnalyticsSnapshot(events, range);
    expect(snap.totalEvents).toBe(3);
    expect(snap.categoryBreakdown.coding).toBe(2);
    expect(snap.categoryBreakdown.learning).toBe(1);
    expect(snap.sourceBreakdown.github).toBe(2);
    expect(snap.topRepositories[0]?.repository).toBe("ai-workspace");
  });

  it("computes comparison against previous period", () => {
    const previous = [
      {
        startedAt: new Date("2026-07-28T10:00:00Z"),
        category: "coding",
        source: "github",
        type: "commit",
        metadata: null,
        durationSeconds: null,
      },
    ];
    const snap = buildAnalyticsSnapshot(events, range, previous);
    expect(snap.comparison?.previousTotal).toBe(1);
    expect(snap.comparison?.changePercent).toBe(200);
  });

  it("fills daily activity for full range", () => {
    const snap = buildAnalyticsSnapshot(events, range);
    expect(snap.dailyActivity.length).toBeGreaterThanOrEqual(7);
    expect(snap.activeDays).toBe(2);
  });

  it("finds peak hours", () => {
    const snap = buildAnalyticsSnapshot(events, range);
    expect(snap.peakHours).not.toBeNull();
  });

  it("includes recorded duration in the snapshot and score", () => {
    const snap = buildAnalyticsSnapshot(events, range);
    expect(snap.totalDurationSeconds).toBe(3600);
  });

  it("buckets hours in the requested time zone", () => {
    const snap = buildAnalyticsSnapshot(events, range, undefined, "Asia/Kolkata");
    // 10:00 UTC = 15:30 IST; 11:00 UTC = 16:30 IST
    expect(snap.hourlyActivity["15"]).toBe(1);
    expect(snap.hourlyActivity["16"]).toBe(1);
    expect(snap.hourlyActivity["10"]).toBeUndefined();
  });
});
