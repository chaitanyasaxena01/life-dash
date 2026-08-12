import { prisma } from "@/lib/db";
import type { SyncResult } from "@life-dash/shared";
import type { ActivityConnector, SyncOptions, SyncStage } from "../types";
import { GitHubClient, GitHubApiError } from "./client";
import { mapSearchCommit, mapSearchIssue } from "./search";
import {
  normalizeGitHubCommit,
  normalizeGitHubIssue,
  normalizeGitHubPR,
  type NormalizedEvent,
} from "@/domain/activity/normalize";
import { upsertNormalizedEvents } from "@/domain/activity/queries";
import { rebuildDailySummaries } from "@/domain/activity/analytics";
import { subDays } from "date-fns";

const SYNC_BUDGET_MS = 50_000;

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

      const normalized: NormalizedEvent[] = [];
      const usedSearch = await this.syncViaSearch({
        client,
        login: ghUser.login,
        since,
        normalized,
        errors,
        onCounts: (c, p, i) => {
          commits = c;
          pullRequests = p;
          issues = i;
        },
        progress,
      });

      if (!usedSearch) {
        await this.syncViaRepos({
          client,
          login: ghUser.login,
          since,
          sinceDays,
          normalized,
          errors,
          deadline: started + SYNC_BUDGET_MS,
          onCounts: (c, p, i) => {
            commits = c;
            pullRequests = p;
            issues = i;
          },
          progress,
        });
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
            via: usedSearch ? "search" : "repos",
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
            via: usedSearch ? "search" : "repos",
          },
        },
      });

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

  private async syncViaSearch(args: {
    client: GitHubClient;
    login: string;
    since: string;
    normalized: NormalizedEvent[];
    errors: string[];
    onCounts: (commits: number, prs: number, issues: number) => void;
    progress: (stage: SyncStage, detail?: string) => void;
  }): Promise<boolean> {
    const { client, login, since, normalized, errors, onCounts, progress } =
      args;
    try {
      progress("fetching_commits", "search");
      const commitHits = await client.searchCommits(login, since);
      let commits = 0;
      for (const hit of commitHits) {
        const event = mapSearchCommit(hit);
        if (!event) continue;
        normalized.push(event);
        commits++;
      }

      progress("fetching_prs", "search");
      const prHits = await client.searchPullRequests(login, since);
      let pullRequests = 0;
      for (const hit of prHits) {
        const event = mapSearchIssue(hit, "pr");
        if (!event) continue;
        normalized.push(event);
        pullRequests++;
      }

      progress("fetching_issues", "search");
      const issueHits = await client.searchIssues(login, since);
      let issues = 0;
      for (const hit of issueHits) {
        const event = mapSearchIssue(hit, "issue");
        if (!event) continue;
        normalized.push(event);
        issues++;
      }

      onCounts(commits, pullRequests, issues);
      return true;
    } catch (e) {
      if (e instanceof GitHubApiError && e.rateLimited) throw e;
      errors.push(
        `Search API unavailable, falling back to repo walk: ${
          e instanceof Error ? e.message : "error"
        }`
      );
      normalized.length = 0;
      onCounts(0, 0, 0);
      return false;
    }
  }

  private async syncViaRepos(args: {
    client: GitHubClient;
    login: string;
    since: string;
    sinceDays: number;
    normalized: NormalizedEvent[];
    errors: string[];
    deadline: number;
    onCounts: (commits: number, prs: number, issues: number) => void;
    progress: (stage: SyncStage, detail?: string) => void;
  }): Promise<void> {
    const {
      client,
      login,
      since,
      sinceDays,
      normalized,
      errors,
      deadline,
      onCounts,
      progress,
    } = args;

    progress("fetching_repos");
    const repos = await client.listRepos();
    const activeRepos = repos.filter((r) => r.pushed_at).slice(0, 25);

    let commits = 0;
    let pullRequests = 0;
    let issues = 0;

    progress("fetching_commits", `${activeRepos.length} repos`);
    for (const repo of activeRepos) {
      if (Date.now() > deadline) {
        errors.push("Stopped early to stay within request time budget");
        break;
      }
      try {
        const [owner, name] = repo.full_name.split("/");
        if (!owner || !name) continue;

        const commitList = await client.listCommits(owner, name, {
          author: login,
          since,
          perPage: 100,
        });

        for (const c of commitList) {
          const date = c.commit.author?.date ?? c.commit.committer?.date;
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
      if (Date.now() > deadline) break;
      try {
        const [owner, name] = repo.full_name.split("/");
        if (!owner || !name) continue;
        const prs = await client.listPullRequests(owner, name, "all");
        for (const pr of prs) {
          if (pr.user?.login !== login) continue;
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
      if (Date.now() > deadline) break;
      try {
        const [owner, name] = repo.full_name.split("/");
        if (!owner || !name) continue;
        const issueList = await client.listIssues(owner, name, "all");
        for (const issue of issueList) {
          if (issue.user?.login !== login) continue;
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

    onCounts(commits, pullRequests, issues);
  }
}
