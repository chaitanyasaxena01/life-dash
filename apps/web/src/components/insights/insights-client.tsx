"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import type { DateRangePreset } from "@life-dash/shared";
import {
  generateInsightsAction,
  getInsightsAction,
} from "@/app/actions/insights";
import { DateRangeSelector } from "@/components/date-range-selector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Sparkles, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";

type Insight = {
  id: string;
  title: string;
  summary: string;
  type: string;
  category: string | null;
  evidence: unknown;
  confidence: string;
  generatedAt: string;
  dateRangeStart: string;
  dateRangeEnd: string;
};

export function InsightsClient() {
  const [preset, setPreset] = useState<DateRangePreset>("this_week");
  const [insights, setInsights] = useState<Insight[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, startGenerate] = useTransition();

  const load = useCallback(async () => {
    const result = await getInsightsAction();
    if (result.success) {
      setInsights(result.data);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await getInsightsAction();
      if (cancelled) return;
      if (result.success) {
        setInsights(result.data);
      } else {
        setError(result.error);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleGenerate() {
    setError(null);
    setInfo(null);
    startGenerate(async () => {
      const result = await generateInsightsAction({ preset });
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (result.data.error) {
        setInfo(result.data.error);
      }
      if (result.data.cached) {
        setInfo("Showing previously generated insights for this data snapshot.");
      }
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Insights</h1>
          <p className="text-sm text-muted-foreground">
            Evidence-based observations from your activity data
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeSelector value={preset} onChange={setPreset} />
          <Button onClick={handleGenerate} disabled={generating}>
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Insights
              </>
            )}
          </Button>
        </div>
      </div>

      {generating && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Analyzing your activity…
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {info && !error && (
        <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          {info}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : insights.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No insights yet"
          description="Generate insights from an analytics snapshot. The model only sees aggregated numbers — never invents activities."
          action={
            <Button onClick={handleGenerate} disabled={generating}>
              <Sparkles className="h-4 w-4" />
              Generate Insights
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {insights.map((insight) => {
            const evidence = Array.isArray(insight.evidence)
              ? (insight.evidence as string[])
              : [];
            return (
              <Card key={insight.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{insight.title}</CardTitle>
                    <Badge variant="outline">{insight.type}</Badge>
                    <Badge
                      variant={
                        insight.confidence === "high"
                          ? "success"
                          : insight.confidence === "medium"
                            ? "warning"
                            : "muted"
                      }
                    >
                      {insight.confidence}
                    </Badge>
                    {insight.category && (
                      <Badge variant="secondary">{insight.category}</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {insight.summary}
                  </p>
                  {evidence.length > 0 && (
                    <ul className="space-y-1 border-t border-border pt-3">
                      <li className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Evidence
                      </li>
                      {evidence.map((e, i) => (
                        <li
                          key={i}
                          className="text-xs text-muted-foreground before:mr-2 before:content-['•']"
                        >
                          {e}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Generated{" "}
                    {format(parseISO(insight.generatedAt), "MMM d, yyyy HH:mm")}{" "}
                    ·{" "}
                    {format(parseISO(insight.dateRangeStart), "MMM d")} –{" "}
                    {format(parseISO(insight.dateRangeEnd), "MMM d")}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
