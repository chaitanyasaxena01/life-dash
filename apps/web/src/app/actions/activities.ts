"use server";

import { revalidatePath } from "next/cache";
import {
  CreateManualActivitySchema,
  UpdateManualActivitySchema,
  TimelineFiltersSchema,
} from "@life-dash/shared";
import { requireUserId, AuthRequiredError } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeManualActivity } from "@/domain/activity/normalize";
import {
  getEventsForUser,
  getEventById,
  deleteEvent,
} from "@/domain/activity/queries";
import { rebuildDailySummaries } from "@/domain/activity/analytics";
import { startOfDay, endOfDay } from "date-fns";

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function createManualActivity(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const userId = await requireUserId();
    const parsed = CreateManualActivitySchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.errors.map((e) => e.message).join(", "),
      };
    }

    const normalized = normalizeManualActivity(parsed.data);
    const event = await prisma.activityEvent.create({
      data: {
        userId,
        source: normalized.source,
        type: normalized.type,
        title: normalized.title,
        description: normalized.description,
        url: normalized.url,
        category: normalized.category,
        startedAt: normalized.startedAt,
        endedAt: normalized.endedAt,
        durationSeconds: normalized.durationSeconds,
        metadata: normalized.metadata
          ? (normalized.metadata as object)
          : undefined,
        externalId: normalized.externalId,
      },
    });

    await rebuildDailySummaries(userId, {
      start: startOfDay(normalized.startedAt),
      end: endOfDay(normalized.startedAt),
    });

    revalidatePath("/dashboard");
    revalidatePath("/timeline");
    revalidatePath("/analytics");

    return { success: true, data: { id: event.id } };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false, error: "Sign in required" };
    }
    console.error(e);
    return { success: false, error: "Failed to create activity" };
  }
}

export async function updateManualActivity(
  id: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const userId = await requireUserId();
    const parsed = UpdateManualActivitySchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid input" };
    }

    const existing = await prisma.activityEvent.findFirst({
      where: { id, userId, source: "manual" },
    });
    if (!existing) {
      return { success: false, error: "Activity not found" };
    }

    const data = parsed.data;
    let durationSeconds = data.durationSeconds ?? existing.durationSeconds;
    const startedAt = data.startedAt ?? existing.startedAt;
    const endedAt =
      data.endedAt !== undefined ? data.endedAt : existing.endedAt;
    if (endedAt && startedAt) {
      durationSeconds = Math.max(
        0,
        Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
      );
    }

    await prisma.activityEvent.update({
      where: { id },
      data: {
        title: data.title ?? existing.title,
        description:
          data.description !== undefined
            ? data.description
            : existing.description,
        category: data.category ?? existing.category,
        startedAt,
        endedAt,
        durationSeconds,
      },
    });

    const days = [existing.startedAt, startedAt];
    const start = startOfDay(new Date(Math.min(...days.map((d) => d.getTime()))));
    const end = endOfDay(new Date(Math.max(...days.map((d) => d.getTime()))));
    await rebuildDailySummaries(userId, { start, end });

    revalidatePath("/dashboard");
    revalidatePath("/timeline");
    revalidatePath("/analytics");
    return { success: true, data: { id } };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false, error: "Sign in required" };
    }
    return { success: false, error: "Failed to update activity" };
  }
}

export async function removeManualActivity(
  id: string
): Promise<ActionResult<null>> {
  try {
    const userId = await requireUserId();
    const existing = await prisma.activityEvent.findFirst({
      where: { id, userId, source: "manual" },
      select: { startedAt: true },
    });
    await deleteEvent(userId, id);
    if (existing) {
      await rebuildDailySummaries(userId, {
        start: startOfDay(existing.startedAt),
        end: endOfDay(existing.startedAt),
      });
    }
    revalidatePath("/dashboard");
    revalidatePath("/timeline");
    revalidatePath("/analytics");
    return { success: true, data: null };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false, error: "Sign in required" };
    }
    return {
      success: false,
      error: e instanceof Error ? e.message : "Failed to delete",
    };
  }
}

export async function fetchTimeline(input: unknown) {
  try {
    const userId = await requireUserId();
    const parsed = TimelineFiltersSchema.safeParse(input ?? {});
    if (!parsed.success) {
      return { success: false as const, error: "Invalid filters" };
    }
    const result = await getEventsForUser(userId, parsed.data);
    return { success: true as const, data: result };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    return { success: false as const, error: "Failed to load timeline" };
  }
}

export async function fetchEventDetail(id: string) {
  try {
    const userId = await requireUserId();
    const event = await getEventById(userId, id);
    if (!event) return { success: false as const, error: "Not found" };
    return { success: true as const, data: event };
  } catch {
    return { success: false as const, error: "Failed to load event" };
  }
}
