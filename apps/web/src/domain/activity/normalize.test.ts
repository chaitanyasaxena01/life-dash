import { describe, it, expect } from "vitest";
import {
  normalizeGitHubCommit,
  normalizeGitHubPR,
  normalizeGitHubIssue,
  normalizeManualActivity,
} from "./normalize";

describe("normalizeGitHubCommit", () => {
  it("maps commit to ActivityEvent shape", () => {
    const event = normalizeGitHubCommit({
      sha: "a82f19cdeadbeef",
      message: "Implement authentication middleware\n\nDetails here",
      repository: "devuser/ai-workspace",
      author: "devuser",
      timestamp: "2026-08-08T14:32:00Z",
      url: "https://github.com/devuser/ai-workspace/commit/a82f19c",
    });

    expect(event.source).toBe("github");
    expect(event.type).toBe("commit");
    expect(event.category).toBe("coding");
    expect(event.title).toBe("Implement authentication middleware");
    expect(event.externalId).toBe(
      "commit:devuser/ai-workspace:a82f19cdeadbeef"
    );
    expect(event.metadata).toMatchObject({
      repository: "devuser/ai-workspace",
      sha: "a82f19cdeadbeef",
    });
  });
});

describe("normalizeGitHubPR", () => {
  it("maps PR with merged state", () => {
    const event = normalizeGitHubPR({
      number: 142,
      title: "Add streaming AI responses",
      repository: "devuser/ai-workspace",
      state: "merged",
      createdAt: "2026-08-01T10:00:00Z",
      mergedAt: "2026-08-02T12:00:00Z",
      url: "https://github.com/devuser/ai-workspace/pull/142",
    });

    expect(event.source).toBe("github");
    expect(event.type).toBe("pull_request");
    expect(event.category).toBe("coding");
    expect(event.title).toContain("PR #142");
    expect(event.externalId).toBe("pr:devuser/ai-workspace:142");
    expect(event.endedAt).toEqual(new Date("2026-08-02T12:00:00Z"));
  });
});

describe("normalizeGitHubIssue", () => {
  it("maps issue to coding event", () => {
    const event = normalizeGitHubIssue({
      number: 12,
      title: "Fix edge case",
      repository: "devuser/life-dash",
      state: "closed",
      createdAt: "2026-08-05T09:00:00Z",
      closedAt: "2026-08-06T11:00:00Z",
      url: "https://github.com/devuser/life-dash/issues/12",
    });

    expect(event.type).toBe("issue");
    expect(event.category).toBe("coding");
    expect(event.externalId).toBe("issue:devuser/life-dash:12");
  });
});

describe("normalizeManualActivity", () => {
  it("computes duration from start/end", () => {
    const start = new Date("2026-08-08T18:00:00Z");
    const end = new Date("2026-08-08T19:30:00Z");
    const event = normalizeManualActivity({
      title: "Study TypeScript",
      category: "learning",
      startedAt: start,
      endedAt: end,
    });

    expect(event.source).toBe("manual");
    expect(event.type).toBe("manual");
    expect(event.category).toBe("learning");
    expect(event.durationSeconds).toBe(90 * 60);
  });
});
