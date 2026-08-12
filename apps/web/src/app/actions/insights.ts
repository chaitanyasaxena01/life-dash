"use server";

import { revalidatePath } from "next/cache";
import { requireUserId, AuthRequiredError } from "@/lib/auth";
import { parseTimeZone, resolveDateRange } from "@/lib/dates";
import { generateInsights, listInsights } from "@/domain/insights/generate";
import type { DateRangePreset } from "@life-dash/shared";

export async function generateInsightsAction(input: {
  preset?: DateRangePreset;
  start?: string;
  end?: string;
  timeZone?: string;
}) {
  try {
    const userId = await requireUserId();
    const preset = input.preset ?? "this_week";
    const timeZone = parseTimeZone(input.timeZone);
    const range = resolveDateRange(
      preset,
      input.start ? new Date(input.start) : undefined,
      input.end ? new Date(input.end) : undefined,
      new Date(),
      timeZone
    );

    const result = await generateInsights(userId, range, timeZone);
    revalidatePath("/insights");
    revalidatePath("/dashboard");
    return { success: true as const, data: result };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    console.error(e);
    return {
      success: false as const,
      error: e instanceof Error ? e.message : "Failed to generate insights",
    };
  }
}

export async function getInsightsAction() {
  try {
    const userId = await requireUserId();
    const insights = await listInsights(userId, 50);
    return {
      success: true as const,
      data: insights.map((i) => ({
        id: i.id,
        title: i.title,
        summary: i.summary,
        type: i.type,
        category: i.category,
        evidence: i.evidence,
        confidence: i.confidence,
        generatedAt: i.generatedAt.toISOString(),
        dateRangeStart: i.dateRangeStart.toISOString(),
        dateRangeEnd: i.dateRangeEnd.toISOString(),
      })),
    };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    return { success: false as const, error: "Failed to load insights" };
  }
}
