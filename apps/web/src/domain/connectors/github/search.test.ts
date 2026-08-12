import { describe, it, expect } from "vitest";
import {
  mapSearchCommit,
  mapSearchIssue,
  repoFromIssueUrl,
} from "./search";

describe("repoFromIssueUrl", () => {
  it("parses owner/repo from the GitHub API repository URL", () => {
    expect(
      repoFromIssueUrl("https://api.github.com/repos/devuser/life-dash")
    ).toBe("devuser/life-dash");
  });

  it("returns null for unexpected URLs", () => {
    expect(repoFromIssueUrl("https://example.com/x")).toBeNull();
  });
});

describe("mapSearchCommit", () => {
  it("normalizes a commit search hit", () => {
    const event = mapSearchCommit({
      sha: "abc123def",
      html_url: "https://github.com/devuser/life-dash/commit/abc123def",
      commit: {
        message: "Fix timezone bucketing\n\nDetails",
        author: { name: "Dev", date: "2026-08-05T10:00:00Z" },
      },
      author: { login: "devuser" },
      repository: { full_name: "devuser/life-dash" },
    });

    expect(event).not.toBeNull();
    expect(event?.type).toBe("commit");
    expect(event?.externalId).toBe("commit:devuser/life-dash:abc123def");
    expect(event?.title).toBe("Fix timezone bucketing");
  });
});

describe("mapSearchIssue", () => {
  it("maps pull requests and ignores the issues-endpoint PR duplicate case", () => {
    const pr = mapSearchIssue(
      {
        number: 12,
        title: "Add search sync",
        html_url: "https://github.com/devuser/life-dash/pull/12",
        state: "closed",
        created_at: "2026-08-01T10:00:00Z",
        closed_at: "2026-08-02T12:00:00Z",
        pull_request: { merged_at: "2026-08-02T12:00:00Z" },
        user: { login: "devuser" },
        repository_url: "https://api.github.com/repos/devuser/life-dash",
      },
      "pr"
    );

    expect(pr?.type).toBe("pull_request");
    expect(pr?.externalId).toBe("pr:devuser/life-dash:12");
    expect(pr?.metadata).toMatchObject({ state: "merged" });
  });

  it("maps issues", () => {
    const issue = mapSearchIssue(
      {
        number: 4,
        title: "Timezone drift",
        html_url: "https://github.com/devuser/life-dash/issues/4",
        state: "open",
        created_at: "2026-08-03T09:00:00Z",
        closed_at: null,
        user: { login: "devuser" },
        repository_url: "https://api.github.com/repos/devuser/life-dash",
      },
      "issue"
    );

    expect(issue?.type).toBe("issue");
    expect(issue?.externalId).toBe("issue:devuser/life-dash:4");
  });
});
