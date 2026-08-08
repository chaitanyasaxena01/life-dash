"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import {
  getConnectedSources,
  syncGitHub,
  disconnectGitHub,
} from "@/app/actions/sources";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Github,
  RefreshCw,
  Unplug,
  Music,
  Calendar,
  Globe,
  Code2,
  Youtube,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import type { SyncResult } from "@life-dash/shared";

const FUTURE = [
  { name: "Spotify", icon: Music },
  { name: "Calendar", icon: Calendar },
  { name: "Browser", icon: Globe },
  { name: "VS Code", icon: Code2 },
  { name: "YouTube", icon: Youtube },
];

const SYNC_STAGES = [
  "Connecting…",
  "Fetching repositories…",
  "Fetching commits…",
  "Fetching PRs…",
  "Fetching issues…",
  "Normalizing events…",
  "Saving events…",
];

export function SourcesClient() {
  const [loading, setLoading] = useState(true);
  const [githubLinked, setGithubLinked] = useState(false);
  const [eventCount, setEventCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("disconnected");
  const [syncing, startSync] = useTransition();
  const [stageIdx, setStageIdx] = useState(0);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applySources = useCallback(
    (result: Awaited<ReturnType<typeof getConnectedSources>>) => {
      if (result.success) {
        setGithubLinked(result.data.githubLinked);
        setEventCount(result.data.githubEventCount);
        const gh = result.data.sources.find((s) => s.source === "github");
        setStatus(
          gh?.status ??
            (result.data.githubLinked ? "connected" : "disconnected")
        );
        const synced = gh?.lastSyncedAt;
        setLastSyncedAt(
          synced
            ? typeof synced === "string"
              ? synced
              : synced.toISOString()
            : null
        );
      } else {
        setError(result.error);
      }
      setLoading(false);
    },
    []
  );

  const load = useCallback(async () => {
    const result = await getConnectedSources();
    applySources(result);
  }, [applySources]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await getConnectedSources();
      if (!cancelled) applySources(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [applySources]);

  // Stage progress while syncing (interval only; idx reset happens in handleSync)
  useEffect(() => {
    if (!syncing) return;
    const id = setInterval(() => {
      setStageIdx((i) => Math.min(i + 1, SYNC_STAGES.length - 1));
    }, 1200);
    return () => clearInterval(id);
  }, [syncing]);

  function handleSync() {
    setError(null);
    setSyncResult(null);
    setStageIdx(0);
    startSync(async () => {
      const result = await syncGitHub();
      if (!result.success) {
        setError(
          "error" in result
            ? (result.error as string)
            : "Sync failed"
        );
      } else if (result.data) {
        setSyncResult(result.data);
      }
      await load();
    });
  }

  function handleDisconnect() {
    startSync(async () => {
      await disconnectGitHub();
      await load();
    });
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sources</h1>
        <p className="text-sm text-muted-foreground">
          Connect data sources. All activity normalizes into a shared event
          model.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          Connected sources
        </h2>
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-muted p-2.5">
                <Github className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">GitHub</CardTitle>
                <div className="mt-1 flex items-center gap-2">
                  {status === "connected" || githubLinked ? (
                    <Badge variant="success" className="gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Connected
                    </Badge>
                  ) : status === "error" ? (
                    <Badge variant="warning">Error</Badge>
                  ) : (
                    <Badge variant="muted">Not connected</Badge>
                  )}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Last sync</p>
                <p className="mt-0.5">
                  {lastSyncedAt
                    ? formatDistanceToNow(
                        typeof lastSyncedAt === "string"
                          ? parseISO(lastSyncedAt)
                          : new Date(lastSyncedAt),
                        { addSuffix: true }
                      )
                    : "Never"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Events</p>
                <p className="mt-0.5 tabular-nums">
                  {eventCount.toLocaleString()}
                </p>
              </div>
            </div>

            {syncing && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                {SYNC_STAGES[stageIdx]}
              </div>
            )}

            {syncResult && !syncing && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-sm">
                <div className="mb-1 flex items-center gap-2 font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Sync complete
                </div>
                <ul className="space-y-0.5 text-muted-foreground">
                  <li>{syncResult.imported.commits} commits</li>
                  <li>{syncResult.imported.pullRequests} pull requests</li>
                  <li>{syncResult.imported.issues} issues</li>
                  <li className="font-medium text-foreground">
                    Total: {syncResult.imported.total} events
                  </li>
                </ul>
                {syncResult.errors.length > 0 && (
                  <p className="mt-2 text-xs text-amber-400">
                    {syncResult.errors.length} non-fatal warning(s)
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleSync}
                disabled={syncing || !githubLinked}
                size="sm"
              >
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Sync Now
              </Button>
              {githubLinked && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnect}
                  disabled={syncing}
                >
                  <Unplug className="h-4 w-4" />
                  Disconnect
                </Button>
              )}
            </div>

            {!githubLinked && (
              <p className="text-xs text-muted-foreground">
                Sign in with GitHub to connect this source and grant API access
                for importing activity.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          Coming soon
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FUTURE.map(({ name, icon: Icon }) => (
            <Card key={name} className="opacity-60">
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{name}</span>
                </div>
                <Badge variant="muted">Coming soon</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
