"use client";

import { format, isToday, isYesterday, parseISO } from "date-fns";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  SOURCE_LABELS,
  TYPE_LABELS,
  type ActivityCategory,
} from "@life-dash/shared";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, GitCommit, GitPullRequest, CircleDot, PenLine } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TimelineEvent {
  id: string;
  title: string | null;
  description: string | null;
  source: string;
  type: string;
  category: string;
  startedAt: string | Date;
  url: string | null;
  metadata?: unknown;
}

function dayLabel(date: Date): string {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE, MMM d");
}

function TypeIcon({ type }: { type: string }) {
  switch (type) {
    case "commit":
      return <GitCommit className="h-4 w-4" />;
    case "pull_request":
      return <GitPullRequest className="h-4 w-4" />;
    case "issue":
      return <CircleDot className="h-4 w-4" />;
    default:
      return <PenLine className="h-4 w-4" />;
  }
}

function repoFromMeta(metadata: unknown): string | null {
  if (metadata && typeof metadata === "object" && "repository" in metadata) {
    const r = (metadata as { repository?: unknown }).repository;
    return typeof r === "string" ? r : null;
  }
  return null;
}

export function TimelineList({
  events,
  onSelect,
  selectedId,
}: {
  events: TimelineEvent[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}) {
  // Group by day
  const groups = new Map<string, TimelineEvent[]>();
  for (const e of events) {
    const d =
      typeof e.startedAt === "string"
        ? parseISO(e.startedAt)
        : new Date(e.startedAt);
    const key = format(d, "yyyy-MM-dd");
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }

  return (
    <div className="space-y-8">
      {[...groups.entries()].map(([day, dayEvents]) => {
        const date = parseISO(day);
        return (
          <section key={day}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {dayLabel(date)}
            </h3>
            <ol className="relative space-y-3 border-l border-border pl-6">
              {dayEvents.map((event) => {
                const started =
                  typeof event.startedAt === "string"
                    ? parseISO(event.startedAt)
                    : new Date(event.startedAt);
                const repo = repoFromMeta(event.metadata);
                const catColor =
                  CATEGORY_COLORS[event.category as ActivityCategory] ??
                  "#6b7280";

                return (
                  <li key={event.id} className="relative">
                    <span
                      className="absolute -left-[1.9rem] top-3 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"
                    >
                      <TypeIcon type={event.type} />
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelect?.(event.id)}
                      className={cn(
                        "w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-accent/30",
                        selectedId === event.id && "border-primary/60 bg-primary/5"
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-mono tabular-nums">
                              {format(started, "HH:mm")}
                            </span>
                            <span>·</span>
                            <span>
                              {SOURCE_LABELS[event.source] ?? event.source}{" "}
                              {TYPE_LABELS[event.type] ?? event.type}
                            </span>
                          </div>
                          <p className="mt-1 font-medium leading-snug">
                            {event.title ?? "Untitled"}
                          </p>
                          {repo && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {repo}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            style={{
                              borderColor: catColor + "55",
                              color: catColor,
                            }}
                          >
                            {CATEGORY_LABELS[
                              event.category as ActivityCategory
                            ] ?? event.category}
                          </Badge>
                          {event.url && (
                            <a
                              href={event.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
