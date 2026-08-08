/**
 * Development seed data.
 * Generates ~30 days of mixed activity so the dashboard is useful
 * before GitHub OAuth is configured.
 *
 * Run: pnpm db:seed
 * Label: clearly development/seed data only.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const REPOS = [
  "ai-workspace",
  "life-dash",
  "personal-site",
  "api-gateway",
  "design-system",
];

const COMMIT_MESSAGES = [
  "Implement authentication middleware",
  "Add streaming AI responses",
  "Fix race condition in sync worker",
  "Refactor activity event model",
  "Improve dashboard performance",
  "Add unit tests for analytics",
  "Update Prisma schema",
  "Wire up GitHub OAuth",
  "Polish empty states",
  "Support custom date ranges",
  "Normalize GitHub commits",
  "Add activity score formula",
  "Create timeline filters",
  "Handle rate limit errors",
  "Seed development data",
];

const MANUAL_TITLES: Array<{ title: string; category: string }> = [
  { title: "Study TypeScript generics", category: "learning" },
  { title: "Read system design chapter", category: "learning" },
  { title: "Team standup", category: "work" },
  { title: "Product planning session", category: "work" },
  { title: "Evening run", category: "health" },
  { title: "Watch conference talk", category: "entertainment" },
  { title: "Deep work block", category: "work" },
  { title: "Practice algorithms", category: "learning" },
];

function daysAgo(n: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(16).padStart(8, "0");
}

async function main() {
  console.log("🌱 Seeding Life Dashboard development data...");

  // Upsert a seed user
  const user = await prisma.user.upsert({
    where: { email: "dev@life-dash.local" },
    update: {},
    create: {
      email: "dev@life-dash.local",
      name: "Dev User",
      image: null,
    },
  });

  console.log(`  User: ${user.email} (${user.id})`);

  // Clear existing seed events for this user
  await prisma.activityEvent.deleteMany({ where: { userId: user.id } });
  await prisma.dailySummary.deleteMany({ where: { userId: user.id } });
  await prisma.aIInsight.deleteMany({ where: { userId: user.id } });
  await prisma.connectedSource.deleteMany({ where: { userId: user.id } });

  await prisma.connectedSource.create({
    data: {
      userId: user.id,
      source: "github",
      status: "connected",
      lastSyncedAt: new Date(),
      eventCount: 0,
      lastSyncMeta: { note: "seed data" },
    },
  });

  const events: Array<{
    userId: string;
    source: string;
    type: string;
    title: string;
    description: string | null;
    url: string | null;
    category: string;
    startedAt: Date;
    endedAt: Date | null;
    durationSeconds: number | null;
    metadata: object;
    externalId: string;
  }> = [];

  // Generate ~30 days of GitHub-like activity
  for (let day = 0; day < 30; day++) {
    // Skip some days for realistic streaks
    if (day % 7 === 6 && Math.random() > 0.3) continue; // light Sundays

    const dayIntensity = day % 7 === 1 || day % 7 === 2 ? 1.4 : 1; // Mon/Tue busier
    const commitCount = Math.floor((2 + Math.random() * 6) * dayIntensity);

    for (let c = 0; c < commitCount; c++) {
      const hour = 9 + Math.floor(Math.random() * 10); // 9–18
      const minute = Math.floor(Math.random() * 60);
      const repo = randomItem(REPOS);
      const msg = randomItem(COMMIT_MESSAGES);
      const sha = hash(`${day}-${c}-${repo}-${msg}`);
      const startedAt = daysAgo(day, hour, minute);

      events.push({
        userId: user.id,
        source: "github",
        type: "commit",
        title: msg,
        description: `Commit on ${repo}`,
        url: `https://github.com/devuser/${repo}/commit/${sha}`,
        category: "coding",
        startedAt,
        endedAt: null,
        durationSeconds: null,
        metadata: {
          repository: repo,
          sha,
          author: "Dev User",
          seed: true,
        },
        externalId: `commit:${repo}:${sha}`,
      });
    }

    // Occasional PRs
    if (Math.random() > 0.55) {
      const repo = randomItem(REPOS);
      const prNum = 100 + day * 3 + Math.floor(Math.random() * 3);
      const startedAt = daysAgo(day, 11 + Math.floor(Math.random() * 4), 0);
      events.push({
        userId: user.id,
        source: "github",
        type: "pull_request",
        title: `PR #${prNum}: ${randomItem(COMMIT_MESSAGES)}`,
        description: "Merged pull request",
        url: `https://github.com/devuser/${repo}/pull/${prNum}`,
        category: "coding",
        startedAt,
        endedAt: daysAgo(day, 15, 0),
        durationSeconds: null,
        metadata: {
          repository: repo,
          number: prNum,
          state: "merged",
          seed: true,
        },
        externalId: `pr:${repo}:${prNum}`,
      });
    }

    // Occasional issues
    if (Math.random() > 0.7) {
      const repo = randomItem(REPOS);
      const issueNum = 50 + day * 2;
      const startedAt = daysAgo(day, 14, 30);
      events.push({
        userId: user.id,
        source: "github",
        type: "issue",
        title: `Issue #${issueNum}: Investigate edge case`,
        description: null,
        url: `https://github.com/devuser/${repo}/issues/${issueNum}`,
        category: "coding",
        startedAt,
        endedAt: null,
        durationSeconds: null,
        metadata: {
          repository: repo,
          number: issueNum,
          state: Math.random() > 0.5 ? "closed" : "open",
          seed: true,
        },
        externalId: `issue:${repo}:${issueNum}`,
      });
    }

    // Manual activities a few times a week
    if (Math.random() > 0.4) {
      const manual = randomItem(MANUAL_TITLES);
      const hour = 18 + Math.floor(Math.random() * 3);
      const startedAt = daysAgo(day, hour, 0);
      const durationMin = 30 + Math.floor(Math.random() * 90);
      const endedAt = new Date(startedAt.getTime() + durationMin * 60_000);
      events.push({
        userId: user.id,
        source: "manual",
        type: "manual",
        title: manual.title,
        description: "Seeded manual activity",
        url: null,
        category: manual.category,
        startedAt,
        endedAt,
        durationSeconds: durationMin * 60,
        metadata: { seed: true },
        externalId: `manual:seed:${day}:${hash(manual.title + day)}`,
      });
    }
  }

  // Batch insert
  const batchSize = 50;
  for (let i = 0; i < events.length; i += batchSize) {
    const batch = events.slice(i, i + batchSize);
    await prisma.activityEvent.createMany({ data: batch });
  }

  await prisma.connectedSource.update({
    where: { userId_source: { userId: user.id, source: "github" } },
    data: { eventCount: events.filter((e) => e.source === "github").length },
  });

  // Generate daily summaries for the last 30 days
  for (let day = 0; day < 30; day++) {
    const date = daysAgo(day, 0, 0);
    date.setHours(0, 0, 0, 0);
    const dayEvents = events.filter((e) => {
      const d = new Date(e.startedAt);
      d.setHours(0, 0, 0, 0);
      return d.getTime() === date.getTime();
    });
    if (dayEvents.length === 0) continue;

    const byCat = (cat: string) =>
      dayEvents.filter((e) => e.category === cat).length;
    const sources = new Set(dayEvents.map((e) => e.source));

    // Simple score: min(100, events * 4 + sources * 10)
    const activityScore = Math.min(
      100,
      dayEvents.length * 4 + sources.size * 10
    );

    await prisma.dailySummary.create({
      data: {
        userId: user.id,
        date,
        totalEvents: dayEvents.length,
        codingEvents: byCat("coding"),
        learningEvents: byCat("learning"),
        workEvents: byCat("work"),
        entertainmentEvents: byCat("entertainment"),
        socialEvents: byCat("social"),
        healthEvents: byCat("health"),
        otherEvents: byCat("other"),
        activeSources: sources.size,
        activityScore,
        categoryBreakdown: {
          coding: byCat("coding"),
          learning: byCat("learning"),
          work: byCat("work"),
          entertainment: byCat("entertainment"),
          social: byCat("social"),
          health: byCat("health"),
          other: byCat("other"),
        },
        sourceBreakdown: Object.fromEntries(
          [...sources].map((s) => [
            s,
            dayEvents.filter((e) => e.source === s).length,
          ])
        ),
      },
    });
  }

  // Sample AI insight
  await prisma.aIInsight.create({
    data: {
      userId: user.id,
      title: "Coding activity concentrated mid-morning",
      summary:
        "Your GitHub activity over the last 30 days peaks between 10 AM and 1 PM, with Monday and Tuesday as your most active days.",
      type: "pattern",
      category: "coding",
      evidence: [
        "Peak hour cluster: 10–13",
        "Mon/Tue show higher event volume",
        `${events.filter((e) => e.source === "github").length} GitHub events in range`,
      ],
      confidence: "high",
      dateRangeStart: daysAgo(30),
      dateRangeEnd: new Date(),
      snapshotHash: "seed",
    },
  });

  console.log(`  ✅ Created ${events.length} activity events`);
  console.log(`  ✅ Daily summaries + sample insight`);
  console.log("🌱 Seed complete (development data only)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
