import { describe, it, expect } from "vitest";
import {
  AIInsightOutputSchema,
  CreateManualActivitySchema,
  deriveCategory,
} from "./types";

describe("deriveCategory", () => {
  it("maps github events to coding", () => {
    expect(deriveCategory("github", "commit")).toBe("coding");
    expect(deriveCategory("github", "pull_request")).toBe("coding");
    expect(deriveCategory("github", "issue")).toBe("coding");
  });
});

describe("CreateManualActivitySchema", () => {
  it("accepts valid input", () => {
    const result = CreateManualActivitySchema.safeParse({
      title: "Study",
      category: "learning",
      startedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty title", () => {
    const result = CreateManualActivitySchema.safeParse({
      title: "",
      category: "learning",
      startedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(false);
  });
});

describe("AIInsightOutputSchema", () => {
  it("accepts valid AI output", () => {
    const result = AIInsightOutputSchema.safeParse({
      insights: [
        {
          title: "Coding increased",
          summary: "You had 24% more GitHub activity this week.",
          type: "trend",
          category: "coding",
          evidence: ["124 events this week", "100 events last week"],
          confidence: "high",
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid AI JSON", () => {
    const result = AIInsightOutputSchema.safeParse({
      insights: [
        {
          title: "Bad",
          summary: "x",
          type: "not-a-type",
          evidence: [],
          confidence: "maybe",
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
