import type { ActivityCategory, ActivitySource, ActivityType } from "@life-dash/shared";
import { deriveCategory } from "@life-dash/shared";

/**
 * Normalized event ready for upsert into ActivityEvent.
 * Connectors map external payloads → NormalizedEvent.
 */
export interface NormalizedEvent {
  source: ActivitySource;
  type: ActivityType;
  title: string | null;
  description: string | null;
  url: string | null;
  category: ActivityCategory;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number | null;
  metadata: Record<string, unknown> | null;
  externalId: string;
}

export interface GitHubCommitInput {
  sha: string;
  message: string;
  repository: string;
  author: string | null;
  timestamp: string | Date;
  url: string;
  htmlUrl?: string;
}

export interface GitHubPRInput {
  number: number;
  title: string;
  repository: string;
  state: "open" | "closed" | "merged";
  createdAt: string | Date;
  closedAt?: string | Date | null;
  mergedAt?: string | Date | null;
  url: string;
  user?: string | null;
}

export interface GitHubIssueInput {
  number: number;
  title: string;
  repository: string;
  state: "open" | "closed";
  createdAt: string | Date;
  closedAt?: string | Date | null;
  url: string;
  user?: string | null;
}

export function normalizeGitHubCommit(input: GitHubCommitInput): NormalizedEvent {
  const startedAt = new Date(input.timestamp);
  return {
    source: "github",
    type: "commit",
    title: input.message.split("\n")[0]?.slice(0, 200) ?? "Commit",
    description: input.message.length > 200 ? input.message : null,
    url: input.htmlUrl ?? input.url,
    category: deriveCategory("github", "commit"),
    startedAt,
    endedAt: null,
    durationSeconds: null,
    metadata: {
      repository: input.repository,
      sha: input.sha,
      author: input.author,
    },
    externalId: `commit:${input.repository}:${input.sha}`,
  };
}

export function normalizeGitHubPR(input: GitHubPRInput): NormalizedEvent {
  const startedAt = new Date(input.createdAt);
  const endedAt = input.mergedAt
    ? new Date(input.mergedAt)
    : input.closedAt
      ? new Date(input.closedAt)
      : null;

  return {
    source: "github",
    type: "pull_request",
    title: `PR #${input.number}: ${input.title}`.slice(0, 200),
    description: `Status: ${input.state}`,
    url: input.url,
    category: deriveCategory("github", "pull_request"),
    startedAt,
    endedAt,
    durationSeconds: null,
    metadata: {
      repository: input.repository,
      number: input.number,
      state: input.state,
      user: input.user ?? null,
    },
    externalId: `pr:${input.repository}:${input.number}`,
  };
}

export function normalizeGitHubIssue(input: GitHubIssueInput): NormalizedEvent {
  const startedAt = new Date(input.createdAt);
  const endedAt = input.closedAt ? new Date(input.closedAt) : null;

  return {
    source: "github",
    type: "issue",
    title: `Issue #${input.number}: ${input.title}`.slice(0, 200),
    description: `Status: ${input.state}`,
    url: input.url,
    category: deriveCategory("github", "issue"),
    startedAt,
    endedAt,
    durationSeconds: null,
    metadata: {
      repository: input.repository,
      number: input.number,
      state: input.state,
      user: input.user ?? null,
    },
    externalId: `issue:${input.repository}:${input.number}`,
  };
}

export function normalizeManualActivity(input: {
  title: string;
  description?: string | null;
  category: ActivityCategory;
  startedAt: Date;
  endedAt?: Date | null;
  durationSeconds?: number | null;
  externalId?: string;
}): NormalizedEvent {
  let durationSeconds = input.durationSeconds ?? null;
  if (
    durationSeconds == null &&
    input.endedAt &&
    input.startedAt
  ) {
    durationSeconds = Math.max(
      0,
      Math.round((input.endedAt.getTime() - input.startedAt.getTime()) / 1000)
    );
  }

  return {
    source: "manual",
    type: "manual",
    title: input.title,
    description: input.description ?? null,
    url: null,
    category: input.category,
    startedAt: input.startedAt,
    endedAt: input.endedAt ?? null,
    durationSeconds,
    metadata: null,
    externalId: input.externalId ?? `manual:${crypto.randomUUID()}`,
  };
}
