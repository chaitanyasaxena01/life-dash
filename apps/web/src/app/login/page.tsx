import { redirect } from "next/navigation";
import { GitBranch } from "lucide-react";
import { auth, signIn } from "@/lib/auth";
import { hasGitHubOAuth, isDevBypassAuth } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  if (isDevBypassAuth()) {
    redirect("/dashboard");
  }

  const githubEnabled = hasGitHubOAuth();

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(217_91%_60%_/_0.12),_transparent_50%)]" />
      <Card className="relative w-full max-w-md border-border/80">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15">
            <GitBranch className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">Life Dashboard</CardTitle>
          <CardDescription className="text-balance">
            Personal analytics for what you actually did with your time —
            starting with GitHub activity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {githubEnabled ? (
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/dashboard" });
              }}
            >
              <Button type="submit" className="w-full" size="lg">
                Continue with GitHub
              </Button>
            </form>
          ) : (
            <div className="space-y-3 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Setup required</p>
              <p>
                Add <code className="text-xs">GITHUB_CLIENT_ID</code> and{" "}
                <code className="text-xs">GITHUB_CLIENT_SECRET</code> to{" "}
                <code className="text-xs">.env</code>, or enable{" "}
                <code className="text-xs">DEV_BYPASS_AUTH=true</code> for local
                development with seed data.
              </p>
            </div>
          )}
          <p className="text-center text-xs text-muted-foreground">
            GitHub OAuth also grants access to import your commits, PRs, and
            issues.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
