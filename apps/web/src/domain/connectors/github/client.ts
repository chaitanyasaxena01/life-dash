/**
 * Thin GitHub REST API client.
 * Access tokens come from Auth.js Account table — never exposed to client.
 */

import type { GitHubSearchCommit, GitHubSearchIssue } from "./search";

export class GitHubApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public rateLimited = false
  ) {
    super(message);
    this.name = "GitHubApiError";
  }
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  pushed_at: string | null;
  owner: { login: string };
}

export interface GitHubCommit {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string } | null;
    committer: { name: string; date: string } | null;
  };
  html_url: string;
  author: { login: string } | null;
}

export interface GitHubPull {
  number: number;
  title: string;
  state: string;
  html_url: string;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  user: { login: string } | null;
  draft?: boolean;
}

export interface GitHubIssue {
  number: number;
  title: string;
  state: string;
  html_url: string;
  created_at: string;
  closed_at: string | null;
  user: { login: string } | null;
  pull_request?: unknown;
}

export class GitHubClient {
  private base = "https://api.github.com";

  constructor(private accessToken: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${this.accessToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...init?.headers,
      },
    });

    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get("x-ratelimit-remaining");
      if (remaining === "0" || res.status === 429) {
        throw new GitHubApiError("GitHub API rate limit exceeded", res.status, true);
      }
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new GitHubApiError(
        `GitHub API error ${res.status}: ${body.slice(0, 200)}`,
        res.status
      );
    }

    return res.json() as Promise<T>;
  }

  async getAuthenticatedUser(): Promise<{ login: string; id: number }> {
    return this.request("/user");
  }

  async listRepos(perPage = 100): Promise<GitHubRepo[]> {
    // User's repos they can push to (owned + collaborator)
    const repos: GitHubRepo[] = [];
    let page = 1;
    while (page <= 5) {
      const batch = await this.request<GitHubRepo[]>(
        `/user/repos?per_page=${perPage}&page=${page}&sort=pushed&affiliation=owner,collaborator`
      );
      repos.push(...batch);
      if (batch.length < perPage) break;
      page++;
    }
    return repos;
  }

  async listCommits(
    owner: string,
    repo: string,
    options: { author?: string; since?: string; perPage?: number } = {}
  ): Promise<GitHubCommit[]> {
    const params = new URLSearchParams();
    params.set("per_page", String(options.perPage ?? 100));
    if (options.author) params.set("author", options.author);
    if (options.since) params.set("since", options.since);

    try {
      return await this.paginate<GitHubCommit>(
        `/repos/${owner}/${repo}/commits?${params}`,
        3
      );
    } catch (e) {
      // Empty repos or access issues — skip
      if (e instanceof GitHubApiError && (e.status === 409 || e.status === 404)) {
        return [];
      }
      throw e;
    }
  }

  async listPullRequests(
    owner: string,
    repo: string,
    state: "open" | "closed" | "all" = "all"
  ): Promise<GitHubPull[]> {
    try {
      return await this.paginate<GitHubPull>(
        `/repos/${owner}/${repo}/pulls?state=${state}&per_page=100&sort=updated&direction=desc`,
        3
      );
    } catch (e) {
      if (e instanceof GitHubApiError && e.status === 404) return [];
      throw e;
    }
  }

  async listIssues(
    owner: string,
    repo: string,
    state: "open" | "closed" | "all" = "all"
  ): Promise<GitHubIssue[]> {
    try {
      const issues = await this.paginate<GitHubIssue>(
        `/repos/${owner}/${repo}/issues?state=${state}&per_page=100&sort=updated&direction=desc`,
        3
      );
      // GitHub returns PRs in issues endpoint — filter them out
      return issues.filter((i) => !i.pull_request);
    } catch (e) {
      if (e instanceof GitHubApiError && e.status === 404) return [];
      throw e;
    }
  }

  async searchCommits(
    author: string,
    sinceIso: string
  ): Promise<GitHubSearchCommit[]> {
    const since = sinceIso.slice(0, 10);
    return this.searchPages<GitHubSearchCommit>(
      `/search/commits?q=${encodeURIComponent(`author:${author} committer-date:>=${since}`)}&per_page=100`
    );
  }

  async searchPullRequests(
    author: string,
    sinceIso: string
  ): Promise<GitHubSearchIssue[]> {
    const since = sinceIso.slice(0, 10);
    return this.searchPages<GitHubSearchIssue>(
      `/search/issues?q=${encodeURIComponent(`author:${author} type:pr created:>=${since}`)}&per_page=100`
    );
  }

  async searchIssues(
    author: string,
    sinceIso: string
  ): Promise<GitHubSearchIssue[]> {
    const since = sinceIso.slice(0, 10);
    return this.searchPages<GitHubSearchIssue>(
      `/search/issues?q=${encodeURIComponent(`author:${author} type:issue created:>=${since}`)}&per_page=100`
    );
  }

  private async paginate<T>(path: string, maxPages = 5): Promise<T[]> {
    const items: T[] = [];
    const hasQuery = path.includes("?");
    const pageSizeMatch = path.match(/per_page=(\d+)/);
    const pageSize = pageSizeMatch ? Number(pageSizeMatch[1]) : 100;
    for (let page = 1; page <= maxPages; page++) {
      const sep = hasQuery ? "&" : "?";
      const url = path.includes("page=")
        ? path
        : `${path}${sep}page=${page}`;
      const batch = await this.request<T[]>(url);
      items.push(...batch);
      if (batch.length < pageSize) break;
    }
    return items;
  }

  private async searchPages<T>(path: string, maxPages = 10): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const data = await this.request<{ items?: T[]; incomplete_results?: boolean }>(
        `${path}&page=${page}`
      );
      const batch = data.items ?? [];
      items.push(...batch);
      if (batch.length < 100) break;
    }
    return items;
  }
}
