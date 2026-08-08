"use server";

import { requireUserId, AuthRequiredError } from "@/lib/auth";
import { resolveDateRange } from "@/lib/dates";
import {
  getAnalyticsSnapshot,
  getGitHubMetrics,
  categoryStatsFromSnapshot,
} from "@/domain/activity/analytics";
import { listInsights } from "@/domain/insights/generate";
import type { DateRangePreset } from "@life-dash/shared";
import { prisma } from "@/lib/db";

export async function getDashboardData(input: {
  preset?: DateRangePreset;
  start?: string;
  end?: string;
}) {
  try {
    const userId = await requireUserId();
    const preset = input.preset ?? "this_week";
    const range = resolveDateRange(
      preset,
      input.start ? new Date(input.start) : undefined,
      input.end ? new Date(input.end) : undefined
    );

    const [snapshot, githubMetrics, insights, recentEvents] =
      await Promise.all([
        getAnalyticsSnapshot(userId, range),
        getGitHubMetrics(userId, range),
        listInsights(userId, 3),
        prisma.activityEvent.findMany({
          where: {
            userId,
            startedAt: { gte: range.start, lte: range.end },
          },
          orderBy: { startedAt: "desc" },
          take: 8,
        }),
      ]);

    return {
      success: true as const,
      data: {
        range: {
          start: range.start.toISOString(),
          end: range.end.toISOString(),
          preset,
        },
        activityScore: snapshot.activityScore,
        totalEvents: snapshot.totalEvents,
        categoryBreakdown: categoryStatsFromSnapshot(snapshot),
        peakActivity: snapshot.peakHours,
        dailyActivity: snapshot.dailyActivity,
        hourlyActivity: snapshot.hourlyActivity,
        sourceBreakdown: snapshot.sourceBreakdown,
        typeBreakdown: snapshot.typeBreakdown,
        topRepositories: snapshot.topRepositories,
        comparison: snapshot.comparison,
        githubMetrics,
        recentInsights: insights.map((i) => ({
          id: i.id,
          title: i.title,
          summary: i.summary,
          type: i.type,
        })),
        recentEvents: recentEvents.map((e) => ({
          id: e.id,
          title: e.title,
          description: e.description,
          source: e.source,
          type: e.type,
          category: e.category,
          startedAt: e.startedAt.toISOString(),
          url: e.url,
          metadata: e.metadata,
        })),
      },
    };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    console.error(e);
    return { success: false as const, error: "Failed to load dashboard" };
  }
}

export async function getAnalyticsData(input: {
  preset?: DateRangePreset;
  start?: string;
  end?: string;
}) {
  return getDashboardData(input);
}
