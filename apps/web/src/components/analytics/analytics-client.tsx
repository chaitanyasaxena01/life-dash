"use client";

import type { DateRangePreset } from "@life-dash/shared";
import { DateRangeSelector } from "@/components/date-range-selector";
import {
  ActivityOverTimeChart,
  ActivityByDayChart,
  CategoryDonut,
  HourlyHeatmap,
} from "@/components/dashboard/activity-chart";
import { GitHubMetrics } from "@/components/dashboard/github-metrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { BarChart3 } from "lucide-react";
import { format, parseISO } from "date-fns";
import type { DashboardViewData } from "@/components/dashboard/dashboard-client";

export function AnalyticsClient({
  preset,
  data,
  error,
}: {
  preset: DateRangePreset;
  data: DashboardViewData | null;
  error?: string;
}) {
  const rangeLabel = data
    ? `${format(parseISO(data.range.start), "MMM d")} – ${format(parseISO(data.range.end), "MMM d, yyyy")}`
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Patterns across categories, days, and hours
          </p>
        </div>
        <DateRangeSelector value={preset} rangeLabel={rangeLabel} />
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {data && data.totalEvents === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics yet"
          description="Import GitHub activity or add manual events to populate charts."
        />
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total events" value={String(data.totalEvents)} />
            <StatCard
              label="Activity score"
              value={`${data.activityScore}/100`}
            />
            <StatCard
              label="vs prior period"
              value={
                data.comparison
                  ? `${data.comparison.changePercent >= 0 ? "+" : ""}${data.comparison.changePercent}%`
                  : "—"
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <CategoryDonut data={data.categoryBreakdown} />
            <ActivityOverTimeChart data={data.dailyActivity} />
            <ActivityByDayChart data={data.dailyActivity} />
            <HourlyHeatmap
              hourly={data.hourlyActivity ?? {}}
              daily={data.dailyActivity}
            />
          </div>

          <GitHubMetrics metrics={data.githubMetrics} />

          {(data.topRepositories?.length ?? 0) > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Top repositories
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data.topRepositories!.map((repo) => {
                    const pct = Math.round(
                      (repo.events / Math.max(1, data.totalEvents)) * 100
                    );
                    return (
                      <li
                        key={repo.repository}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="font-mono text-xs sm:text-sm">
                          {repo.repository}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {repo.events} events · {pct}%
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          )}

          <p className="text-xs text-muted-foreground">
            Hours are shown in {data.range.timeZone}. GitHub commits are
            discrete events — charts show counts, not coding hours, unless a
            duration is recorded.
          </p>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
