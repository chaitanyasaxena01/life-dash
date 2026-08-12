"use server";

import { revalidatePath } from "next/cache";
import { requireUserId, AuthRequiredError } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { GitHubConnector } from "@/domain/connectors/github/sync";

export async function getConnectedSources() {
  try {
    const userId = await requireUserId();
    const sources = await prisma.connectedSource.findMany({
      where: { userId },
      orderBy: { source: "asc" },
    });

    // Check if GitHub account exists even without ConnectedSource row
    const githubAccount = await prisma.account.findFirst({
      where: { userId, provider: "github" },
      select: { id: true, providerAccountId: true },
    });

    const githubEvents = await prisma.activityEvent.count({
      where: { userId, source: "github" },
    });

    return {
      success: true as const,
      data: {
        sources: sources.map((source) => ({
          ...source,
          lastSyncedAt: source.lastSyncedAt
            ? source.lastSyncedAt.toISOString()
            : null,
          createdAt: source.createdAt.toISOString(),
          updatedAt: source.updatedAt.toISOString(),
        })),
        githubLinked: Boolean(githubAccount),
        githubEventCount: githubEvents,
      },
    };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    return { success: false as const, error: "Failed to load sources" };
  }
}

export async function syncGitHub() {
  try {
    const userId = await requireUserId();
    const connector = new GitHubConnector(userId);
    const result = await connector.sync({ sinceDays: 90 });

    revalidatePath("/dashboard");
    revalidatePath("/timeline");
    revalidatePath("/analytics");
    revalidatePath("/sources");

    return { success: result.success, data: result };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    console.error(e);
    return {
      success: false as const,
      error: e instanceof Error ? e.message : "Sync failed",
    };
  }
}

export async function disconnectGitHub() {
  try {
    const userId = await requireUserId();
    const connector = new GitHubConnector(userId);
    await connector.disconnect();
    revalidatePath("/sources");
    return { success: true as const, data: null };
  } catch (e) {
    if (e instanceof AuthRequiredError) {
      return { success: false as const, error: "Sign in required" };
    }
    return { success: false as const, error: "Disconnect failed" };
  }
}
