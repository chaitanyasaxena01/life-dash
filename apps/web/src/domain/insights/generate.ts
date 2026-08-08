import OpenAI from "openai";
import { createHash } from "crypto";
import { prisma } from "@/lib/db";
import {
  AIInsightOutputSchema,
  type AnalyticsSnapshot,
} from "@life-dash/shared";
import { getAnalyticsSnapshot } from "@/domain/activity/analytics";
import { previousPeriod } from "@/lib/dates";
import type { DateRange } from "@life-dash/shared";
import { INSIGHT_SYSTEM_PROMPT, buildInsightUserPrompt } from "./prompt";
import { hasOpenAI } from "@/lib/env";

export function hashSnapshot(snapshot: AnalyticsSnapshot): string {
  return createHash("sha256")
    .update(JSON.stringify(snapshot))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Generate AI insights from an analytics snapshot.
 * Validates output with Zod. Stores results. Does not re-generate identical snapshots.
 */
export async function generateInsights(
  userId: string,
  range: DateRange
): Promise<{
  insights: Array<{
    id: string;
    title: string;
    summary: string;
    type: string;
    category: string | null;
    evidence: unknown;
    confidence: string;
    generatedAt: Date;
  }>;
  cached: boolean;
  error?: string;
}> {
  const snapshot = await getAnalyticsSnapshot(userId, range);
  const snapshotHash = hashSnapshot(snapshot);

  // Return existing insights for same range+hash (avoid regen on every load)
  const existing = await prisma.aIInsight.findMany({
    where: {
      userId,
      snapshotHash,
      dateRangeStart: range.start,
      dateRangeEnd: range.end,
    },
    orderBy: { generatedAt: "desc" },
    take: 10,
  });

  if (existing.length > 0) {
    return {
      insights: existing.map((i) => ({
        id: i.id,
        title: i.title,
        summary: i.summary,
        type: i.type,
        category: i.category,
        evidence: i.evidence,
        confidence: i.confidence,
        generatedAt: i.generatedAt,
      })),
      cached: true,
    };
  }

  if (snapshot.totalEvents === 0) {
    return {
      insights: [],
      cached: false,
      error: "No activity in this period to analyze.",
    };
  }

  if (!hasOpenAI()) {
    // Deterministic fallback insights without OpenAI
    const fallback = buildFallbackInsights(snapshot, range, userId);
    return { insights: await fallback, cached: false };
  }

  try {
    const prevRange = previousPeriod(range);
    const prevSnapshot = await getAnalyticsSnapshot(userId, prevRange);

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INSIGHT_SYSTEM_PROMPT },
        {
          role: "user",
          content: buildInsightUserPrompt(
            JSON.stringify(snapshot),
            JSON.stringify(prevSnapshot)
          ),
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        insights: [],
        cached: false,
        error: "AI returned malformed JSON.",
      };
    }

    const validated = AIInsightOutputSchema.safeParse(parsed);
    if (!validated.success) {
      return {
        insights: [],
        cached: false,
        error: "AI response failed validation.",
      };
    }

    // Delete old insights for this exact range (replace)
    await prisma.aIInsight.deleteMany({
      where: {
        userId,
        dateRangeStart: range.start,
        dateRangeEnd: range.end,
      },
    });

    const created = await Promise.all(
      validated.data.insights.map((insight) =>
        prisma.aIInsight.create({
          data: {
            userId,
            title: insight.title,
            summary: insight.summary,
            type: insight.type,
            category: insight.category ?? null,
            evidence: insight.evidence,
            confidence: insight.confidence,
            dateRangeStart: range.start,
            dateRangeEnd: range.end,
            snapshotHash,
          },
        })
      )
    );

    return {
      insights: created.map((i) => ({
        id: i.id,
        title: i.title,
        summary: i.summary,
        type: i.type,
        category: i.category,
        evidence: i.evidence,
        confidence: i.confidence,
        generatedAt: i.generatedAt,
      })),
      cached: false,
    };
  } catch (e) {
    console.error("Insight generation failed:", e);
    // Fallback on API failure
    const fallback = await buildFallbackInsights(snapshot, range, userId);
    return {
      insights: fallback,
      cached: false,
      error: e instanceof Error ? e.message : "AI generation failed",
    };
  }
}

/** Rule-based insights when OpenAI is unavailable — still evidence-backed. */
async function buildFallbackInsights(
  snapshot: AnalyticsSnapshot,
  range: DateRange,
  userId: string
) {
  const insights: Array<{
    title: string;
    summary: string;
    type: string;
    category: string | null;
    evidence: string[];
    confidence: string;
  }> = [];

  if (snapshot.comparison) {
    const change = snapshot.comparison.changePercent;
    insights.push({
      title:
        change >= 0
          ? "Overall activity increased"
          : "Overall activity decreased",
      summary: `You had ${snapshot.totalEvents} events this period vs ${snapshot.comparison.previousTotal} last period (${change >= 0 ? "+" : ""}${change}%).`,
      type: "trend",
      category: null,
      evidence: [
        `${snapshot.totalEvents} events current`,
        `${snapshot.comparison.previousTotal} events previous`,
        `${change}% change`,
      ],
      confidence: "high",
    });
  }

  if (snapshot.peakHours) {
    insights.push({
      title: "Peak activity window",
      summary: `Your activity was concentrated between ${snapshot.peakHours.label}.`,
      type: "pattern",
      category: "coding",
      evidence: [
        `Peak window: ${snapshot.peakHours.label}`,
        `Active days: ${snapshot.activeDays}`,
      ],
      confidence: "high",
    });
  }

  if (snapshot.topRepositories.length > 0) {
    const top = snapshot.topRepositories[0]!;
    const pct = Math.round((top.events / Math.max(1, snapshot.totalEvents)) * 100);
    insights.push({
      title: `Focus on ${top.repository}`,
      summary: `${pct}% of activity (${top.events} events) occurred in ${top.repository} across ${snapshot.topRepositories.length} repositories.`,
      type: "observation",
      category: "coding",
      evidence: [
        `${top.repository}: ${top.events} events`,
        `${snapshot.topRepositories.length} repositories total`,
      ],
      confidence: "high",
    });
  }

  const busiest = [...snapshot.dailyActivity].sort(
    (a, b) => b.events - a.events
  )[0];
  if (busiest && busiest.events > 0) {
    insights.push({
      title: "Most active day",
      summary: `${busiest.date} was your most active day with ${busiest.events} events.`,
      type: "comparison",
      category: null,
      evidence: [`${busiest.date}: ${busiest.events} events`],
      confidence: "high",
    });
  }

  const snapshotHash = hashSnapshot(snapshot);

  await prisma.aIInsight.deleteMany({
    where: {
      userId,
      dateRangeStart: range.start,
      dateRangeEnd: range.end,
    },
  });

  const created = await Promise.all(
    insights.slice(0, 5).map((insight) =>
      prisma.aIInsight.create({
        data: {
          userId,
          title: insight.title,
          summary: insight.summary,
          type: insight.type,
          category: insight.category,
          evidence: insight.evidence,
          confidence: insight.confidence,
          dateRangeStart: range.start,
          dateRangeEnd: range.end,
          snapshotHash,
        },
      })
    )
  );

  return created.map((i) => ({
    id: i.id,
    title: i.title,
    summary: i.summary,
    type: i.type,
    category: i.category,
    evidence: i.evidence,
    confidence: i.confidence,
    generatedAt: i.generatedAt,
  }));
}

export async function listInsights(userId: string, limit = 20) {
  return prisma.aIInsight.findMany({
    where: { userId },
    orderBy: { generatedAt: "desc" },
    take: limit,
  });
}
