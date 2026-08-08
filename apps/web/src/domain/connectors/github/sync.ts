import { prisma } from "@/lib/db";
import type { SyncResult } from "@life-dash/shared";
import type { ActivityConnector, SyncOptions } from "../types";
import { GitHubClient, GitHubApiError } from "./client";
import {
  normalizeGitHubCommit,
  normalizeGitHubPR,
  normalizeGitHubIssue,
  type NormalizedEvent,
} from "@/domain/activity/normalize";
import { upsertNormalizedEvents } from "@/domain/activity/queries";
import { rebuildDailySummaries } from "@/domain/activity/analytics";
import { subDays } from "date-fns";

/**
 * GitHubConnector — implements ActivityConnector for GitHub.
 * Tokens are read from the Auth.js Account table (encrypted at rest by DB).
 */
export class GitHubConnector implements ActivityConnector {
  source = "github" as const;

  constructor(private userId: string) {}

  private async getAccessToken(): Promise<string> {
    const account = await prisma.account.findFirst({
      where: { userId: this.userId, provider: "github" },
      select: { access_token: true, expires_at: true },
    });

    if (!account?.access_token) {
      throw new Error(
        "GitHub not connected. Sign in with GitHub to grant API access."
      );
    }

    // expires_at is unix seconds; GitHub tokens from OAuth often don't expire
    if (account.expires_at && account.expires_at * 1000 < Date.now()) {
      throw new Error(
        "GitHub access token expired. Please sign out and sign in again."
      );
    }

    return account.access_token;
  }

  async connect(): Promise<void> {
    const token = await this.getAccessToken();
    const client = new GitHubClient(token);
    const user = await client.getAuthenticatedUser();

    await prisma.connectedSource.upsert({
      where: {
        userId_source: { userId: this.userId, source: "github" },
      },
      create: {
        userId: this.userId,
        source: "github",
        status: "connected",
        config: { login: user.login },
      },
      update: {
        status: "connected",
        config: { login: user.login },
      },
    });
  }

  async disconnect(): Promise<void> {
    await prisma.connectedSource.updateMany({
      where: { userId: this.userId, source: "github" },
      data: { status: "disconnected" },
    });
    // Note: we intentionally do NOT delete ActivityEvents on disconnect
  }

  async sync(options: SyncOptions = {}): Promise<SyncResult> {
    const started = Date.now();
    const sinceDays = options.sinceDays ?? 90;
    const since = subDays(new Date(), sinceDays).toISOString();
    const progress = options.onProgress ?? (() => {});

    const errors: string[] = [];
    let commits = 0;
    let pullRequests = 0;
    let issues = 0;

    try {
      progress("connecting");
      const token = await this.getAccessToken();
      const client = new GitHubClient(token);
      const ghUser = await client.getAuthenticatedUser();

      await this.connect();

      progress("fetching_repos");
      const repos = await client.listRepos();
      // Focus on recently pushed repos (cap for rate limits)
      const activeRepos = repos
        .filter((r) => r.pushed_at)
        .slice(0, 25);

      const normalized: NormalizedEvent[] = [];

      progress("fetching_commits", `${activeRepos.length} repos`);
      for (const repo of activeRepos) {
        try {
          const [owner, name] = repo.full_name.split("/");
          if (!owner || !name) continue;

          const commitList = await client.listCommits(owner, name, {
            author: ghUser.login,
            since,
            perPage: 50,
          });

          for (const c of commitList) {
            const date =
              c.commit.author?.date ?? c.commit.committer?.date;
            if (!date) continue;
            normalized.push(
              normalizeGitHubCommit({
                sha: c.sha,
                message: c.commit.message,
                repository: repo.full_name,
                author: c.author?.login ?? c.commit.author?.name ?? null,
                timestamp: date,
                url: c.html_url,
              })
            );
            commits++;
          }
        } catch (e) {
          if (e instanceof GitHubApiError && e.rateLimited) throw e;
          errors.push(
            `Commits ${repo.full_name}: ${e instanceof Error ? e.message : "error"}`
          );
        }
      }

      progress("fetching_prs");
      for (const repo of activeRepos.slice(0, 15)) {
        try {
          const [owner, name] = repo.full_name.split("/");
          if (!owner || !name) continue;
          const prs = await client.listPullRequests(owner, name, "all");
          for (const pr of prs) {
            // Only user's PRs
            if (pr.user?.login !== ghUser.login) continue;
            const created = new Date(pr.created_at);
            if (created < subDays(new Date(), sinceDays)) continue;

            const state =
              pr.merged_at != null
                ? "merged"
                : pr.state === "closed"
                  ? "closed"
                  : "open";

            normalized.push(
              normalizeGitHubPR({
                number: pr.number,
                title: pr.title,
                repository: repo.full_name,
                state,
                createdAt: pr.created_at,
                closedAt: pr.closed_at,
                mergedAt: pr.merged_at,
                url: pr.html_url,
                user: pr.user?.login,
              })
            );
            pullRequests++;
          }
        } catch (e) {
          if (e instanceof GitHubApiError && e.rateLimited) throw e;
          errors.push(
            `PRs ${repo.full_name}: ${e instanceof Error ? e.message : "error"}`
          );
        }
      }

      progress("fetching_issues");
      for (const repo of activeRepos.slice(0, 15)) {
        try {
          const [owner, name] = repo.full_name.split("/");
          if (!owner || !name) continue;
          const issueList = await client.listIssues(owner, name, "all");
          for (const issue of issueList) {
            if (issue.user?.login !== ghUser.login) continue;
            const created = new Date(issue.created_at);
            if (created < subDays(new Date(), sinceDays)) continue;

            normalized.push(
              normalizeGitHubIssue({
                number: issue.number,
                title: issue.title,
                repository: repo.full_name,
                state: issue.state === "closed" ? "closed" : "open",
                createdAt: issue.created_at,
                closedAt: issue.closed_at,
                url: issue.html_url,
                user: issue.user?.login,
              })
            );
            issues++;
          }
        } catch (e) {
          if (e instanceof GitHubApiError && e.rateLimited) throw e;
          errors.push(
            `Issues ${repo.full_name}: ${e instanceof Error ? e.message : "error"}`
          );
        }
      }

      progress("normalizing", `${normalized.length} events`);
      progress("saving");
      const { created, updated } = await upsertNormalizedEvents(
        this.userId,
        normalized.map((n) => ({
          ...n,
          metadata: n.metadata as object | null,
        }))
      );

      const eventCount = await prisma.activityEvent.count({
        where: { userId: this.userId, source: "github" },
      });

      await prisma.connectedSource.upsert({
        where: {
          userId_source: { userId: this.userId, source: "github" },
        },
        create: {
          userId: this.userId,
          source: "github",
          status: "connected",
          lastSyncedAt: new Date(),
          eventCount,
          lastSyncMeta: {
            created,
            updated,
            commits,
            pullRequests,
            issues,
          },
          config: { login: ghUser.login },
        },
        update: {
          status: "connected",
          lastSyncedAt: new Date(),
          eventCount,
          lastSyncMeta: {
            created,
            updated,
            commits,
            pullRequests,
            issues,
          },
        },
      });

      // Rebuild daily summaries for sync window
      await rebuildDailySummaries(this.userId, {
        start: subDays(new Date(), sinceDays),
        end: new Date(),
      });

      progress("complete");

      return {
        success: true,
        source: "github",
        imported: {
          commits,
          pullRequests,
          issues,
          other: 0,
          total: normalized.length,
        },
        skipped: updated,
        errors,
        durationMs: Date.now() - started,
      };
    } catch (e) {
      progress("error", e instanceof Error ? e.message : "Unknown error");

      await prisma.connectedSource.updateMany({
        where: { userId: this.userId, source: "github" },
        data: {
          status: "error",
          lastSyncMeta: {
            error: e instanceof Error ? e.message : "Unknown error",
          },
        },
      });

      return {
        success: false,
        source: "github",
        imported: {
          commits,
          pullRequests,
          issues,
          other: 0,
          total: commits + pullRequests + issues,
        },
        skipped: 0,
        errors: [
          ...errors,
          e instanceof Error ? e.message : "Unknown sync error",
        ],
        durationMs: Date.now() - started,
      };
    }
  }
}
