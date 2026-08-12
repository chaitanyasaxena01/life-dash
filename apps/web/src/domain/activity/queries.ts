import { prisma } from "@/lib/db";
import type { TimelineFilters } from "@life-dash/shared";
import type { Prisma } from "@life-dash/db";

export async function getEventsForUser(
  userId: string,
  filters: TimelineFilters
) {
  const where: Prisma.ActivityEventWhereInput = {
    userId,
  };

  if (filters.source) where.source = filters.source;
  if (filters.category) where.category = filters.category;
  if (filters.type) where.type = filters.type;

  if (filters.start || filters.end) {
    where.startedAt = {};
    if (filters.start) where.startedAt.gte = filters.start;
    if (filters.end) where.startedAt.lte = filters.end;
  }

  if (filters.search) {
    const q = filters.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      // repository is in metadata JSON — also match title path
    ];
  }

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 50;
  const skip = (page - 1) * pageSize;

  const [events, total] = await Promise.all([
    prisma.activityEvent.findMany({
      where,
      orderBy: { startedAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.activityEvent.count({ where }),
  ]);

  return {
    events,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getEventById(userId: string, id: string) {
  return prisma.activityEvent.findFirst({
    where: { id, userId },
  });
}

export async function deleteEvent(userId: string, id: string) {
  const existing = await prisma.activityEvent.findFirst({
    where: { id, userId, source: "manual" },
  });
  if (!existing) {
    throw new Error("Event not found or not deletable");
  }
  await prisma.activityEvent.delete({ where: { id } });
  return true;
}

export async function upsertNormalizedEvents(
  userId: string,
  events: Array<{
    source: string;
    type: string;
    title: string | null;
    description: string | null;
    url: string | null;
    category: string;
    startedAt: Date;
    endedAt: Date | null;
    durationSeconds: number | null;
    metadata: object | null;
    externalId: string;
  }>
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;
  const chunkSize = 25;

  for (let i = 0; i < events.length; i += chunkSize) {
    const chunk = events.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map((event) => {
        const metadata = (event.metadata ?? undefined) as
          | Prisma.InputJsonValue
          | undefined;
        return prisma.activityEvent.upsert({
          where: {
            userId_source_externalId: {
              userId,
              source: event.source,
              externalId: event.externalId,
            },
          },
          create: {
            userId,
            source: event.source,
            type: event.type,
            title: event.title,
            description: event.description,
            url: event.url,
            category: event.category,
            startedAt: event.startedAt,
            endedAt: event.endedAt,
            durationSeconds: event.durationSeconds,
            metadata,
            externalId: event.externalId,
          },
          update: {
            title: event.title,
            description: event.description,
            url: event.url,
            category: event.category,
            startedAt: event.startedAt,
            endedAt: event.endedAt,
            durationSeconds: event.durationSeconds,
            metadata,
            type: event.type,
          },
        });
      })
    );

    for (const result of results) {
      // Prisma upsert doesn't tell create vs update easily — use createdAt ≈ updatedAt heuristic
      if (
        Math.abs(result.createdAt.getTime() - result.updatedAt.getTime()) < 2000
      ) {
        created++;
      } else {
        updated++;
      }
    }
  }

  return { created, updated };
}

export async function countEventsBySource(userId: string, source: string) {
  return prisma.activityEvent.count({ where: { userId, source } });
}
