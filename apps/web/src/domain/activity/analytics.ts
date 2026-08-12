import { prisma } from "@/lib/db";
import type { AnalyticsSnapshot, ActivityCategory, DateRange } from "@life-dash/shared";
import { ACTIVITY_CATEGORIES } from "@life-dash/shared";
import {
  previousPeriod,
  formatDayKey,
  daysInRange,
  hourKey,
  utcDateFromDayKey,
} from "@/lib/dates";
import {
  computeActivityScore,
  computeDailyActivityScore,
} from "@/domain/scoring/activityScore";
import { differenceInCalendarDays } from "date-fns";

type EventRow = {
  startedAt: Date;
  category: string;
  source: string;
  type: string;
  metadata: unknown;
  durationSeconds: number | null;
};

function repositoryFromMeta(metadata: unknown): string | null {
  if (metadata && typeof metadata === "object" && "repository" in metadata) {
    const r = (metadata as { repository?: unknown }).repository;
    return typeof r === "string" ? r : null;
  }
  return null;
}

export async function fetchEventsInRange(
  userId: string,
  range: DateRange
): Promise<EventRow[]> {
  return prisma.activityEvent.findMany({
    where: {
      userId,
      startedAt: { gte: range.start, lte: range.end },
    },
    select: {
      startedAt: true,
      category: true,
      source: true,
      type: true,
      metadata: true,
      durationSeconds: true,
    },
    orderBy: { startedAt: "asc" },
  });
}

export function buildAnalyticsSnapshot(
  events: EventRow[],
  range: DateRange,
  previousEvents?: EventRow[],
  timeZone = "UTC"
): AnalyticsSnapshot {
  const categoryBreakdown: Record<string, number> = {};
  const sourceBreakdown: Record<string, number> = {};
  const typeBreakdown: Record<string, number> = {};
  const hourlyActivity: Record<string, number> = {};
  const dailyMap = new Map<string, number>();
  const repoMap = new Map<string, number>();
  let totalDurationSeconds = 0;

  for (const e of events) {
    categoryBreakdown[e.category] = (categoryBreakdown[e.category] ?? 0) + 1;
    sourceBreakdown[e.source] = (sourceBreakdown[e.source] ?? 0) + 1;
    typeBreakdown[e.type] = (typeBreakdown[e.type] ?? 0) + 1;
    totalDurationSeconds += e.durationSeconds ?? 0;

    const hour = hourKey(e.startedAt, timeZone);
    hourlyActivity[hour] = (hourlyActivity[hour] ?? 0) + 1;

    const day = formatDayKey(e.startedAt, timeZone);
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);

    const repo = repositoryFromMeta(e.metadata);
    if (repo) repoMap.set(repo, (repoMap.get(repo) ?? 0) + 1);
  }

  // Fill all days in range
  const allDays = daysInRange(range.start, range.end, timeZone);
  const dailyActivity = allDays.map((date) => ({
    date,
    events: dailyMap.get(date) ?? 0,
  }));

  const activeDays = dailyActivity.filter((d) => d.events > 0).length;
  const periodDays = Math.max(
    1,
    differenceInCalendarDays(range.end, range.start) + 1
  );
  const uniqueCategories = Object.keys(categoryBreakdown).length;

  const activityScore = computeActivityScore({
    eventCount: events.length,
    activeDays,
    periodDays,
    uniqueCategories,
    totalDurationSeconds,
  });

  const peakHours = computePeakHours(hourlyActivity);

  const topRepositories = [...repoMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([repository, count]) => ({ repository, events: count }));

  let comparison: AnalyticsSnapshot["comparison"];
  if (previousEvents) {
    const prevCat: Record<string, number> = {};
    for (const e of previousEvents) {
      prevCat[e.category] = (prevCat[e.category] ?? 0) + 1;
    }
    const categoryChanges: Record<string, number> = {};
    for (const cat of ACTIVITY_CATEGORIES) {
      const curr = categoryBreakdown[cat] ?? 0;
      const prev = prevCat[cat] ?? 0;
      if (prev === 0) {
        categoryChanges[cat] = curr > 0 ? 100 : 0;
      } else {
        categoryChanges[cat] = Math.round(((curr - prev) / prev) * 100);
      }
    }
    const previousTotal = previousEvents.length;
    const changePercent =
      previousTotal === 0
        ? events.length > 0
          ? 100
          : 0
        : Math.round(((events.length - previousTotal) / previousTotal) * 100);

    comparison = {
      previousTotal,
      changePercent,
      categoryChanges,
    };
  }

  return {
    dateRange: {
      start: range.start.toISOString(),
      end: range.end.toISOString(),
    },
    totalEvents: events.length,
    categoryBreakdown,
    dailyActivity,
    hourlyActivity,
    sourceBreakdown,
    typeBreakdown,
    topRepositories,
    totalDurationSeconds,
    activityScore,
    peakHours,
    activeDays,
    comparison,
  };
}

function computePeakHours(
  hourly: Record<string, number>
): AnalyticsSnapshot["peakHours"] {
  const entries = Object.entries(hourly)
    .map(([h, c]) => [Number(h), c] as const)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) return null;

  // Find densest 3-hour window
  let bestStart = entries[0]![0];
  let bestSum = 0;
  for (let start = 0; start <= 21; start++) {
    let sum = 0;
    for (let h = start; h < start + 3; h++) {
      sum += hourly[h.toString().padStart(2, "0")] ?? 0;
    }
    if (sum > bestSum) {
      bestSum = sum;
      bestStart = start;
    }
  }

  if (bestSum === 0) return null;

  const end = bestStart + 3;
  const fmt = (h: number) => {
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12} ${period}`;
  };

  return {
    start: bestStart,
    end,
    label: `${fmt(bestStart)} – ${fmt(end)}`,
  };
}

export async function getAnalyticsSnapshot(
  userId: string,
  range: DateRange,
  timeZone = "UTC"
): Promise<AnalyticsSnapshot> {
  const prev = previousPeriod(range);
  const [events, previousEvents] = await Promise.all([
    fetchEventsInRange(userId, range),
    fetchEventsInRange(userId, prev),
  ]);
  return buildAnalyticsSnapshot(events, range, previousEvents, timeZone);
}

export async function getGitHubMetrics(
  userId: string,
  range: DateRange,
  timeZone = "UTC"
) {
  const events = await prisma.activityEvent.findMany({
    where: {
      userId,
      source: "github",
      startedAt: { gte: range.start, lte: range.end },
    },
    select: {
      type: true,
      startedAt: true,
      metadata: true,
    },
  });

  if (events.length === 0) {
    return {
      commits: 0,
      pullRequests: 0,
      issues: 0,
      repositories: 0,
      activeDays: 0,
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  const commits = events.filter((e) => e.type === "commit").length;
  const pullRequests = events.filter((e) => e.type === "pull_request").length;
  const issues = events.filter((e) => e.type === "issue").length;
  const repos = new Set(
    events
      .map((e) => repositoryFromMeta(e.metadata))
      .filter((r): r is string => Boolean(r))
  );

  const daySet = new Set(events.map((e) => formatDayKey(e.startedAt, timeZone)));
  const activeDays = daySet.size;

  // Streaks based on all github events for user (not just range) for current streak
  const allGithubDays = await prisma.activityEvent.findMany({
    where: { userId, source: "github" },
    select: { startedAt: true },
    orderBy: { startedAt: "desc" },
    take: 5000,
  });
  const allDays = [
    ...new Set(allGithubDays.map((e) => formatDayKey(e.startedAt, timeZone))),
  ].sort();

  const { currentStreak, longestStreak } = computeStreaks(allDays, timeZone);

  return {
    commits,
    pullRequests,
    issues,
    repositories: repos.size,
    activeDays,
    currentStreak,
    longestStreak,
  };
}

function computeStreaks(
  sortedDaysAsc: string[],
  timeZone = "UTC"
): {
  currentStreak: number;
  longestStreak: number;
} {
  if (sortedDaysAsc.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < sortedDaysAsc.length; i++) {
    const prev = utcDateFromDayKey(sortedDaysAsc[i - 1]!);
    const curr = utcDateFromDayKey(sortedDaysAsc[i]!);
    const diff = Math.round(
      (curr.getTime() - prev.getTime()) / (24 * 60 * 60 * 1000)
    );
    if (diff === 1) {
      run++;
      longest = Math.max(longest, run);
    } else if (diff > 1) {
      run = 1;
    }
  }

  // Current streak: walk back from today/yesterday in the user time zone
  const today = formatDayKey(new Date(), timeZone);
  const yesterday = formatDayKey(
    new Date(Date.now() - 86400000),
    timeZone
  );
  const daySet = new Set(sortedDaysAsc);
  let current = 0;
  let cursor =
    daySet.has(today) ? today : daySet.has(yesterday) ? yesterday : null;

  if (cursor) {
    while (daySet.has(cursor)) {
      current++;
      const d = utcDateFromDayKey(cursor);
      d.setUTCDate(d.getUTCDate() - 1);
      cursor = formatDayKey(d, "UTC");
    }
  }

  return { currentStreak: current, longestStreak: longest };
}

export function categoryStatsFromSnapshot(
  snapshot: AnalyticsSnapshot
): Array<{
  category: ActivityCategory;
  count: number;
  percent: number;
  changePercent: number | null;
}> {
  const total = snapshot.totalEvents || 1;
  return ACTIVITY_CATEGORIES.map((category) => {
    const count = snapshot.categoryBreakdown[category] ?? 0;
    const change = snapshot.comparison?.categoryChanges[category] ?? null;
    return {
      category,
      count,
      percent: Math.round((count / total) * 100),
      changePercent: change,
    };
  }).filter((c) => c.count > 0 || (c.changePercent != null && c.changePercent !== 0));
}

/** Rebuild DailySummary rows for a user over a date range (UTC calendar days). */
export async function rebuildDailySummaries(
  userId: string,
  range: DateRange
): Promise<number> {
  const events = await fetchEventsInRange(userId, range);
  const byDay = new Map<string, EventRow[]>();

  for (const e of events) {
    const key = formatDayKey(e.startedAt, "UTC");
    const list = byDay.get(key) ?? [];
    list.push(e);
    byDay.set(key, list);
  }

  const allDays = daysInRange(range.start, range.end, "UTC");
  let count = 0;

  for (const day of allDays) {
    const dayEvents = byDay.get(day) ?? [];
    const date = utcDateFromDayKey(day);

    if (dayEvents.length === 0) {
      await prisma.dailySummary.deleteMany({
        where: { userId, date },
      });
      continue;
    }

    const byCat = (cat: string) =>
      dayEvents.filter((e) => e.category === cat).length;
    const sources = new Set(dayEvents.map((e) => e.source));
    const cats = new Set(dayEvents.map((e) => e.category));
    const totalDurationSeconds = dayEvents.reduce(
      (sum, e) => sum + (e.durationSeconds ?? 0),
      0
    );

    const activityScore = computeDailyActivityScore(
      dayEvents.length,
      cats.size,
      sources.size,
      totalDurationSeconds
    );

    const hourly: Record<string, number> = {};
    for (const e of dayEvents) {
      const h = hourKey(e.startedAt, "UTC");
      hourly[h] = (hourly[h] ?? 0) + 1;
    }

    const categoryBreakdown = Object.fromEntries(
      [...cats].map((c) => [c, byCat(c)])
    );
    const sourceBreakdown = Object.fromEntries(
      [...sources].map((s) => [
        s,
        dayEvents.filter((e) => e.source === s).length,
      ])
    );

    await prisma.dailySummary.upsert({
      where: { userId_date: { userId, date } },
      create: {
        userId,
        date,
        totalEvents: dayEvents.length,
        codingEvents: byCat("coding"),
        learningEvents: byCat("learning"),
        workEvents: byCat("work"),
        entertainmentEvents: byCat("entertainment"),
        socialEvents: byCat("social"),
        healthEvents: byCat("health"),
        otherEvents: byCat("other"),
        activeSources: sources.size,
        activityScore,
        categoryBreakdown,
        hourlyBreakdown: hourly,
        sourceBreakdown,
        metadata: { totalDurationSeconds },
      },
      update: {
        totalEvents: dayEvents.length,
        codingEvents: byCat("coding"),
        learningEvents: byCat("learning"),
        workEvents: byCat("work"),
        entertainmentEvents: byCat("entertainment"),
        socialEvents: byCat("social"),
        healthEvents: byCat("health"),
        otherEvents: byCat("other"),
        activeSources: sources.size,
        activityScore,
        categoryBreakdown,
        hourlyBreakdown: hourly,
        sourceBreakdown,
        metadata: { totalDurationSeconds },
      },
    });
    count++;
  }
  return count;
}

/** Daily series from the rollup table. Rebuilds if totals drift from events. */
export async function getDailySeries(
  userId: string,
  range: DateRange,
  timeZone = "UTC"
): Promise<Array<{ date: string; events: number }>> {
  const events = await fetchEventsInRange(userId, range);
  const expected = events.length;

  if (timeZone === "UTC") {
    const summaries = await prisma.dailySummary.findMany({
      where: {
        userId,
        date: { gte: range.start, lte: range.end },
      },
      select: { date: true, totalEvents: true },
    });
    const rolled = summaries.reduce((sum, row) => sum + row.totalEvents, 0);
    if (rolled !== expected) {
      await rebuildDailySummaries(userId, range);
    }
    const fresh =
      rolled === expected
        ? summaries
        : await prisma.dailySummary.findMany({
            where: {
              userId,
              date: { gte: range.start, lte: range.end },
            },
            select: { date: true, totalEvents: true },
          });
    const byDay = new Map(
      fresh.map((row) => [formatDayKey(row.date, "UTC"), row.totalEvents])
    );
    return daysInRange(range.start, range.end, "UTC").map((date) => ({
      date,
      events: byDay.get(date) ?? 0,
    }));
  }

  const dailyMap = new Map<string, number>();
  for (const e of events) {
    const key = formatDayKey(e.startedAt, timeZone);
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
  }
  return daysInRange(range.start, range.end, timeZone).map((date) => ({
    date,
    events: dailyMap.get(date) ?? 0,
  }));
}
