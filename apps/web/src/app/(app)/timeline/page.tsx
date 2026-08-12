import { fetchTimeline, fetchEventDetail } from "@/app/actions/activities";
import { TimelineClient } from "@/components/timeline/timeline-client";
import { rangeFromSearchParams } from "@/lib/rangeParams";
import type {
  ActivityCategory,
  ActivitySource,
  ActivityType,
} from "@life-dash/shared";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_SOURCES,
  ACTIVITY_TYPES,
} from "@life-dash/shared";

function asOne(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { preset, range } = rangeFromSearchParams(params);
  const sourceRaw = asOne(params.source);
  const categoryRaw = asOne(params.category);
  const typeRaw = asOne(params.type);
  const search = asOne(params.q) ?? "";
  const selectedId = asOne(params.event) ?? null;

  const source = ACTIVITY_SOURCES.includes(sourceRaw as ActivitySource)
    ? (sourceRaw as ActivitySource)
    : undefined;
  const category = ACTIVITY_CATEGORIES.includes(categoryRaw as ActivityCategory)
    ? (categoryRaw as ActivityCategory)
    : undefined;
  const type = ACTIVITY_TYPES.includes(typeRaw as ActivityType)
    ? (typeRaw as ActivityType)
    : undefined;

  const result = await fetchTimeline({
    source,
    category,
    type,
    search: search.trim() || undefined,
    start: range.start,
    end: range.end,
    page: 1,
    pageSize: 100,
  });

  const detail =
    selectedId && result.success
      ? await fetchEventDetail(selectedId)
      : null;

  return (
    <TimelineClient
      preset={preset}
      source={source ?? "all"}
      category={category ?? "all"}
      type={type ?? "all"}
      search={search}
      selectedId={selectedId}
      events={
        result.success
          ? result.data.events.map((event) => ({
              id: event.id,
              title: event.title,
              description: event.description,
              source: event.source,
              type: event.type,
              category: event.category,
              startedAt: event.startedAt.toISOString(),
              url: event.url,
              metadata: event.metadata,
            }))
          : []
      }
      total={result.success ? result.data.total : 0}
      error={result.success ? undefined : result.error}
      detail={
        detail && detail.success
          ? {
              ...detail.data,
              startedAt: detail.data.startedAt.toISOString(),
              endedAt: detail.data.endedAt
                ? detail.data.endedAt.toISOString()
                : null,
            }
          : null
      }
    />
  );
}
