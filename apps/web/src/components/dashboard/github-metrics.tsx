import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import { GitCommit, GitPullRequest, CircleDot, FolderGit2, Flame, CalendarDays } from "lucide-react";

interface GitHubMetricsProps {
  metrics: {
    commits: number;
    pullRequests: number;
    issues: number;
    repositories: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
  } | null;
}

const items = [
  { key: "commits" as const, label: "Commits", icon: GitCommit },
  { key: "pullRequests" as const, label: "Pull Requests", icon: GitPullRequest },
  { key: "issues" as const, label: "Issues", icon: CircleDot },
  { key: "repositories" as const, label: "Repositories", icon: FolderGit2 },
  { key: "activeDays" as const, label: "Active days", icon: CalendarDays },
  { key: "currentStreak" as const, label: "Current streak", icon: Flame },
];

export function GitHubMetrics({ metrics }: GitHubMetricsProps) {
  if (!metrics) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          GitHub Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map(({ key, label, icon: Icon }) => (
            <div
              key={key}
              className="rounded-lg border border-border bg-muted/30 px-3 py-3"
            >
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {formatNumber(metrics[key])}
                {key.includes("Streak") || key === "currentStreak" ? (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    days
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Longest streak: {metrics.longestStreak} days · Counts are events, not
          hours of coding.
        </p>
      </CardContent>
    </Card>
  );
}
