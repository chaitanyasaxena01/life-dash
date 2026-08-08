"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import type {
  ActivityCategory,
  ActivitySource,
  ActivityType,
  DateRangePreset,
} from "@life-dash/shared";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_SOURCES,
  ACTIVITY_TYPES,
  CATEGORY_LABELS,
  SOURCE_LABELS,
  TYPE_LABELS,
} from "@life-dash/shared";
import { fetchTimeline, fetchEventDetail } from "@/app/actions/activities";
import { DateRangeSelector } from "@/components/date-range-selector";
import { AddActivityDialog } from "@/components/activities/add-activity-dialog";
import { TimelineList } from "@/components/timeline/timeline-list";
import { resolveDateRange } from "@/lib/dates";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Activity, Search, ExternalLink } from "lucide-react";
import { format, parseISO } from "date-fns";

export function TimelineClient() {
  const [preset, setPreset] = useState<DateRangePreset>("this_week");
  const [source, setSource] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [type, setType] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [events, setEvents] = useState<
    Array<{
      id: string;
      title: string | null;
      description: string | null;
      source: string;
      type: string;
      category: string;
      startedAt: Date | string;
      url: string | null;
      metadata: unknown;
    }>
  >([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    id: string;
    title: string | null;
    description: string | null;
    source: string;
    type: string;
    category: string;
    startedAt: Date;
    endedAt: Date | null;
    url: string | null;
    metadata: unknown;
    externalId: string;
  } | null>(null);

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const range = resolveDateRange(preset);
      const result = await fetchTimeline({
        source: source === "all" ? undefined : (source as ActivitySource),
        category:
          category === "all" ? undefined : (category as ActivityCategory),
        type: type === "all" ? undefined : (type as ActivityType),
        search: search.trim() || undefined,
        start: range.start,
        end: range.end,
        page: 1,
        pageSize: 100,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setEvents(result.data.events);
      setTotal(result.data.total);
    });
  }, [preset, source, category, type, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    fetchEventDetail(selectedId).then((res) => {
      if (!cancelled && res.success) setDetail(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Timeline</h1>
          <p className="text-sm text-muted-foreground">
            Chronological activity feed · {total} events
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeSelector value={preset} onChange={setPreset} />
          <AddActivityDialog onCreated={load} />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search activities…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {ACTIVITY_SOURCES.map((s) => (
              <SelectItem key={s} value={s}>
                {SOURCE_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {ACTIVITY_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {ACTIVITY_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {pending && events.length === 0 ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity found"
          description="Try a different date range or filters, or add a manual activity."
          action={<AddActivityDialog onCreated={load} />}
        />
      ) : (
        <TimelineList
          events={events}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      )}

      {/* Detail dialog */}
      <Dialog
        open={!!selectedId}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedId(null);
            setDetail(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {detail
                ? `${SOURCE_LABELS[detail.source] ?? detail.source} ${TYPE_LABELS[detail.type] ?? detail.type}`
                : "Activity"}
            </DialogTitle>
          </DialogHeader>
          {detail ? (
            <DetailBody detail={detail} />
          ) : (
            <Skeleton className="h-32" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailBody({
  detail,
}: {
  detail: {
    title: string | null;
    description: string | null;
    source: string;
    type: string;
    category: string;
    startedAt: Date | string;
    url: string | null;
    metadata: unknown;
  };
}) {
  const meta =
    detail.metadata && typeof detail.metadata === "object"
      ? (detail.metadata as Record<string, unknown>)
      : null;
  const repository =
    meta && typeof meta.repository === "string" ? meta.repository : null;
  const sha = meta && typeof meta.sha === "string" ? meta.sha : null;

  return (
    <div className="space-y-3 text-sm">
      <p className="text-base font-medium">{detail.title}</p>
      {detail.description && (
        <p className="text-muted-foreground">{detail.description}</p>
      )}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
        <div>
          <p className="text-xs text-muted-foreground">Category</p>
          <Badge variant="outline" className="mt-1">
            {CATEGORY_LABELS[detail.category as ActivityCategory] ??
              detail.category}
          </Badge>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Timestamp</p>
          <p className="mt-1 font-mono text-xs">
            {format(
              typeof detail.startedAt === "string"
                ? parseISO(detail.startedAt)
                : detail.startedAt,
              "MMM d, yyyy — HH:mm"
            )}
          </p>
        </div>
        {repository ? (
          <div>
            <p className="text-xs text-muted-foreground">Repository</p>
            <p className="mt-1">{repository}</p>
          </div>
        ) : null}
        {sha ? (
          <div>
            <p className="text-xs text-muted-foreground">Commit</p>
            <p className="mt-1 font-mono text-xs">{sha.slice(0, 7)}</p>
          </div>
        ) : null}
      </div>
      {detail.url ? (
        <Button asChild variant="outline" size="sm">
          <a href={detail.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            Open on GitHub
          </a>
        </Button>
      ) : null}
    </div>
  );
}
