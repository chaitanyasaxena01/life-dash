"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import type {
  ActivityCategory,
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
import { DateRangeSelector } from "@/components/date-range-selector";
import { AddActivityDialog } from "@/components/activities/add-activity-dialog";
import { TimelineList } from "@/components/timeline/timeline-list";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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

type TimelineEvent = {
  id: string;
  title: string | null;
  description: string | null;
  source: string;
  type: string;
  category: string;
  startedAt: Date | string;
  url: string | null;
  metadata: unknown;
};

type EventDetail = {
  title: string | null;
  description: string | null;
  source: string;
  type: string;
  category: string;
  startedAt: Date | string;
  endedAt?: Date | string | null;
  url: string | null;
  metadata: unknown;
};

export function TimelineClient({
  preset,
  source,
  category,
  type,
  search,
  selectedId,
  events,
  total,
  error,
  detail,
}: {
  preset: DateRangePreset;
  source: string;
  category: string;
  type: string;
  search: string;
  selectedId: string | null;
  events: TimelineEvent[];
  total: number;
  error?: string;
  detail: EventDetail | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === "all") params.delete(key);
      else params.set(key, value);
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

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
          <DateRangeSelector value={preset} />
          <AddActivityDialog onCreated={() => router.refresh()} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <form
          className="relative min-w-[200px] flex-1"
          action={(formData) => {
            updateParams({ q: String(formData.get("q") ?? "").trim() || null });
          }}
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            name="q"
            defaultValue={search}
            placeholder="Search activities…"
          />
        </form>
        <Select
          value={source}
          onValueChange={(value) => updateParams({ source: value })}
        >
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
        <Select
          value={category}
          onValueChange={(value) => updateParams({ category: value })}
        >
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
        <Select
          value={type}
          onValueChange={(value) => updateParams({ type: value })}
        >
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

      {events.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity found"
          description="Try a different date range or filters, or add a manual activity."
          action={<AddActivityDialog onCreated={() => router.refresh()} />}
        />
      ) : (
        <TimelineList
          events={events}
          selectedId={selectedId}
          onSelect={(id) => updateParams({ event: id })}
        />
      )}

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) updateParams({ event: null });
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
          {detail ? <DetailBody detail={detail} /> : pending ? null : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailBody({ detail }: { detail: EventDetail }) {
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
