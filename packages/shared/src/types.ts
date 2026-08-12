import { z } from "zod";

// ─── Activity taxonomy ────────────────────────────────────────

export const ACTIVITY_SOURCES = ["github", "manual"] as const;
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number];

export const FUTURE_SOURCES = [
  "spotify",
  "calendar",
  "browser",
  "youtube",
  "todoist",
  "notion",
  "fitness",
  "vscode",
  "slack",
] as const;

export const ACTIVITY_TYPES = [
  "commit",
  "pull_request",
  "issue",
  "repository",
  "manual",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_CATEGORIES = [
  "coding",
  "learning",
  "work",
  "entertainment",
  "social",
  "health",
  "other",
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const INSIGHT_TYPES = [
  "trend",
  "comparison",
  "pattern",
  "milestone",
  "observation",
] as const;
export type InsightType = (typeof INSIGHT_TYPES)[number];

export const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

// ─── Date ranges ──────────────────────────────────────────────

export const DATE_RANGE_PRESETS = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "custom",
] as const;
export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

export interface DateRange {
  start: Date;
  end: Date;
  preset?: DateRangePreset;
}

// ─── Zod schemas ──────────────────────────────────────────────

export const ActivitySourceSchema = z.enum(ACTIVITY_SOURCES);
export const ActivityTypeSchema = z.enum(ACTIVITY_TYPES);
export const ActivityCategorySchema = z.enum(ACTIVITY_CATEGORIES);
export const InsightTypeSchema = z.enum(INSIGHT_TYPES);
export const ConfidenceLevelSchema = z.enum(CONFIDENCE_LEVELS);

export const CreateManualActivitySchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  category: ActivityCategorySchema,
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date().optional().nullable(),
  durationSeconds: z.number().int().positive().optional().nullable(),
});
export type CreateManualActivityInput = z.infer<
  typeof CreateManualActivitySchema
>;

export const UpdateManualActivitySchema = CreateManualActivitySchema.partial();
export type UpdateManualActivityInput = z.infer<
  typeof UpdateManualActivitySchema
>;

export const TimelineFiltersSchema = z.object({
  source: ActivitySourceSchema.optional(),
  category: ActivityCategorySchema.optional(),
  type: ActivityTypeSchema.optional(),
  search: z.string().max(200).optional(),
  start: z.coerce.date().optional(),
  end: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type TimelineFilters = z.infer<typeof TimelineFiltersSchema>;

// ─── Analytics snapshot (sent to AI) ──────────────────────────

export const AnalyticsSnapshotSchema = z.object({
  dateRange: z.object({
    start: z.string(),
    end: z.string(),
  }),
  totalEvents: z.number(),
  categoryBreakdown: z.record(z.string(), z.number()),
  dailyActivity: z.array(
    z.object({
      date: z.string(),
      events: z.number(),
    })
  ),
  hourlyActivity: z.record(z.string(), z.number()),
  sourceBreakdown: z.record(z.string(), z.number()),
  typeBreakdown: z.record(z.string(), z.number()),
  topRepositories: z.array(
    z.object({
      repository: z.string(),
      events: z.number(),
    })
  ),
  totalDurationSeconds: z.number().default(0),
  activityScore: z.number(),
  peakHours: z.object({
    start: z.number(),
    end: z.number(),
    label: z.string(),
  }).nullable(),
  activeDays: z.number(),
  comparison: z
    .object({
      previousTotal: z.number(),
      changePercent: z.number(),
      categoryChanges: z.record(z.string(), z.number()),
    })
    .optional(),
});
export type AnalyticsSnapshot = z.infer<typeof AnalyticsSnapshotSchema>;

// ─── AI insight validation ────────────────────────────────────

export const AIInsightOutputSchema = z.object({
  insights: z.array(
    z.object({
      title: z.string().min(1).max(200),
      summary: z.string().min(1).max(1000),
      type: InsightTypeSchema,
      category: ActivityCategorySchema.optional().nullable(),
      evidence: z.array(z.string()).min(1).max(10),
      confidence: ConfidenceLevelSchema,
    })
  ),
});
export type AIInsightOutput = z.infer<typeof AIInsightOutputSchema>;

// ─── Sync result ──────────────────────────────────────────────

export const SyncResultSchema = z.object({
  success: z.boolean(),
  source: ActivitySourceSchema,
  imported: z.object({
    commits: z.number().default(0),
    pullRequests: z.number().default(0),
    issues: z.number().default(0),
    other: z.number().default(0),
    total: z.number(),
  }),
  skipped: z.number().default(0),
  errors: z.array(z.string()).default([]),
  durationMs: z.number(),
});
export type SyncResult = z.infer<typeof SyncResultSchema>;

// ─── Dashboard metrics ────────────────────────────────────────

export interface CategoryStat {
  category: ActivityCategory;
  count: number;
  percent: number;
  changePercent: number | null;
}

export interface DashboardMetrics {
  activityScore: number;
  totalEvents: number;
  categoryBreakdown: CategoryStat[];
  peakActivity: { start: number; end: number; label: string } | null;
  dailyActivity: Array<{ date: string; events: number }>;
  recentInsights: Array<{
    id: string;
    title: string;
    summary: string;
    type: string;
  }>;
  githubMetrics: {
    commits: number;
    pullRequests: number;
    issues: number;
    repositories: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
  } | null;
}

// ─── Category derivation ──────────────────────────────────────

/** Map source+type → default category. Manual events use user choice. */
export function deriveCategory(
  source: ActivitySource | string,
  type: ActivityType | string
): ActivityCategory {
  if (source === "github") {
    switch (type) {
      case "commit":
      case "pull_request":
      case "issue":
      case "repository":
        return "coding";
      default:
        return "coding";
    }
  }
  return "other";
}

export const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  coding: "Coding",
  learning: "Learning",
  work: "Work",
  entertainment: "Entertainment",
  social: "Social",
  health: "Health",
  other: "Other",
};

export const CATEGORY_COLORS: Record<ActivityCategory, string> = {
  coding: "#3b82f6",
  learning: "#8b5cf6",
  work: "#f59e0b",
  entertainment: "#ec4899",
  social: "#10b981",
  health: "#14b8a6",
  other: "#6b7280",
};

export const SOURCE_LABELS: Record<string, string> = {
  github: "GitHub",
  manual: "Manual",
};

export const TYPE_LABELS: Record<string, string> = {
  commit: "Commit",
  pull_request: "Pull Request",
  issue: "Issue",
  repository: "Repository",
  manual: "Manual",
};
