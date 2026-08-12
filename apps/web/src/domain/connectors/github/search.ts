import {
  normalizeGitHubCommit,
  normalizeGitHubIssue,
  normalizeGitHubPR,
  type NormalizedEvent,
} from "@/domain/activity/normalize";

export interface GitHubSearchCommit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name?: string; date?: string } | null;
    committer?: { name?: string; date?: string } | null;
  };
  author: { login: string } | null;
  repository: { full_name: string };
}

export interface GitHubSearchIssue {
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  closed_at: string | null;
  pull_request?: { merged_at?: string | null } | null;
  user: { login: string } | null;
  repository_url: string;
}

export function repoFromIssueUrl(repositoryUrl: string): string | null {
  const match = repositoryUrl.match(/repos\/([^/]+\/[^/]+)$/);
  return match?.[1] ?? null;
}

export function mapSearchCommit(
  hit: GitHubSearchCommit
): NormalizedEvent | null {
  const date =
    hit.commit.author?.date ?? hit.commit.committer?.date ?? null;
  if (!date || !hit.repository?.full_name || !hit.sha) return null;

  return normalizeGitHubCommit({
    sha: hit.sha,
    message: hit.commit.message,
    repository: hit.repository.full_name,
    author: hit.author?.login ?? hit.commit.author?.name ?? null,
    timestamp: date,
    url: hit.html_url,
  });
}

export function mapSearchIssue(
  hit: GitHubSearchIssue,
  kind: "pr" | "issue"
): NormalizedEvent | null {
  const repository = repoFromIssueUrl(hit.repository_url);
  if (!repository) return null;

  if (kind === "pr") {
    const mergedAt = hit.pull_request?.merged_at ?? null;
    const state =
      mergedAt != null ? "merged" : hit.state === "closed" ? "closed" : "open";
    return normalizeGitHubPR({
      number: hit.number,
      title: hit.title,
      repository,
      state,
      createdAt: hit.created_at,
      closedAt: hit.closed_at,
      mergedAt,
      url: hit.html_url,
      user: hit.user?.login,
    });
  }

  return normalizeGitHubIssue({
    number: hit.number,
    title: hit.title,
    repository,
    state: hit.state === "closed" ? "closed" : "open",
    createdAt: hit.created_at,
    closedAt: hit.closed_at,
    url: hit.html_url,
    user: hit.user?.login,
  });
}
