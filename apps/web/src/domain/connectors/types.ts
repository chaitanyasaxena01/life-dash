import type { ActivitySource, SyncResult } from "@life-dash/shared";

/**
 * Abstraction for external data sources.
 * V1: GitHubConnector. Future: Spotify, Calendar, etc.
 */
export interface ActivityConnector {
  source: ActivitySource;
  connect(): Promise<void>;
  sync(options?: SyncOptions): Promise<SyncResult>;
  disconnect(): Promise<void>;
}

export interface SyncOptions {
  /** How far back to fetch (days). Default 90. */
  sinceDays?: number;
  onProgress?: (stage: SyncStage, detail?: string) => void;
}

export type SyncStage =
  | "connecting"
  | "fetching_repos"
  | "fetching_commits"
  | "fetching_prs"
  | "fetching_issues"
  | "normalizing"
  | "saving"
  | "complete"
  | "error";
