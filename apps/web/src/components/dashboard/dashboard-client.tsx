"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DateRangePreset } from "@life-dash/shared";
import { getDashboardData } from "@/app/actions/analytics";
import { DateRangeSelector } from "@/components/date-range-selector";
import { ActivityScore } from "@/components/dashboard/activity-score";
import { CategoryBreakdown } from "@/components/dashboard/category-breakdown";
import {
  ActivityOverTimeChart,
} from "@/components/dashboard/activity-chart";
import { GitHubMetrics } from "@/components/dashboard/github-metrics";
import { AddActivityDialog } from "@/components/activities/add-activity-dialog";
import { TimelineList } from "@/components/timeline/timeline-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Clock, Activity } from "lucide-react";
import { format, parseISO } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type DashboardData = Extract<
  Awaited<ReturnType<typeof getDashboardData>>,
  { success: true }
>["data"];

export function DashboardClient({
  initialPreset = "this_week",
}: {
  initialPreset?: DateRangePreset;
}) {
  const router = useRouter();
  const [preset, setPreset] = useState<DateRangePreset>(initialPreset);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback((p: DateRangePreset) => {
    startTransition(async () => {
      setError(null);
      const result = await getDashboardData({ preset: p });
      if (!result.success) {
        setError(result.error);
        setData(null);
        return;
      }
      setData(result.data);
    });
  }, []);

  useEffect(() => {
    load(preset);
  }, [preset, load]);

  const rangeLabel = data
    ? `${format(parseISO(data.range.start), "MMM d")} – ${format(parseISO(data.range.end), "MMM d, yyyy")}`
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            What did you actually do with your time?
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeSelector
            value={preset}
            onChange={setPreset}
            rangeLabel={rangeLabel}
          />
          <AddActivityDialog onCreated={() => load(preset)} />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {pending && !data ? (
        <DashboardSkeleton />
      ) : data && data.totalEvents === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity found"
          description="Connect GitHub or add a manual activity to start building your timeline."
          action={
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/sources">Connect sources</Link>
              </Button>
              <AddActivityDialog onCreated={() => load(preset)} />
            </div>
          }
        />
      ) : data ? (
        <>
          {/* Top metrics row */}
          <div className="grid gap-4 md:grid-cols-3">
            <ActivityScore score={data.activityScore} />
            <CategoryBreakdown items={data.categoryBreakdown} />
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  When was I most active?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-primary/15 p-2.5">
                    <Clock className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold">
                      {data.peakActivity?.label ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Peak activity window
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Total events: </span>
                  <span className="font-semibold tabular-nums">
                    {data.totalEvents}
                  </span>
                  {data.comparison && (
                    <span
                      className={
                        data.comparison.changePercent >= 0
                          ? "ml-2 text-emerald-400"
                          : "ml-2 text-rose-400"
                      }
                    >
                      {data.comparison.changePercent >= 0 ? "+" : ""}
                      {data.comparison.changePercent}% vs prior period
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ActivityOverTimeChart
              data={data.dailyActivity}
              title="Weekly trend"
            />
            <GitHubMetrics metrics={data.githubMetrics} />
          </div>

          {/* Insights + recent timeline */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Sparkles className="h-4 w-4 text-primary" />
                  AI Insights
                </CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/insights">View all</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.recentInsights.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Generate insights from the Insights page to see patterns
                    here.
                  </p>
                ) : (
                  data.recentInsights.map((insight) => (
                    <div
                      key={insight.id}
                      className="rounded-lg border border-border bg-muted/20 p-3"
                    >
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{insight.title}</p>
                        <Badge variant="muted">{insight.type}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {insight.summary}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Recent activity
                </CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/timeline">Timeline</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.recentEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No events yet.</p>
                ) : (
                  <TimelineList
                    events={data.recentEvents}
                    onSelect={(id) => router.push(`/timeline?event=${id}`)}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
