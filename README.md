# Life Dashboard

<p align="center">
  <strong>Personal analytics for how you actually spend your time.</strong>
</p>

<p align="center">
  Not a habit tracker. Not a todo app. Not a productivity timer.<br />
  A <strong>data aggregation and analytics platform</strong> that normalizes activity from multiple sources into one event model.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=flat-square&logo=prisma&logoColor=white" />
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-workspace-F69220?style=flat-square&logo=pnpm&logoColor=white" />
  <img alt="Turborepo" src="https://img.shields.io/badge/Turborepo-monorepo-EF4444?style=flat-square&logo=turborepo&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green?style=flat-square" />
</p>

---

## Why this exists

> **What did I actually do with my time, and what patterns can I learn from it?**

Life Dashboard answers five questions at a glance:

| Question | Answered by |
|----------|-------------|
| How active was I? | Transparent **Activity Score** (0–100) |
| What did I spend time on? | Category breakdown (coding, learning, work, …) |
| What changed? | Period-over-period trends |
| When was I most active? | Peak hour window + heatmaps |
| What should I know? | Evidence-based **AI insights** |

---

## Architecture

```text
┌─────────────┐   ┌──────────────┐   ┌───────────────┐   ┌─────────────┐
│  GitHub     │──▶│  Connectors  │──▶│ Normalization │──▶│ Event Store │
│  Manual     │   │  (extensible)│   │ → ActivityEvent│   │  PostgreSQL │
└─────────────┘   └──────────────┘   └───────────────┘   └──────┬──────┘
                                                                │
                    ┌───────────────────────────────────────────┘
                    ▼
            ┌───────────────┐     ┌────────────┐     ┌─────────────┐
            │ Analytics     │────▶│ Dashboard  │     │ AI Insights │
            │ Engine        │     │ Timeline   │     │ (snapshot)  │
            └───────────────┘     └────────────┘     └─────────────┘
```

**V1 sources:** GitHub · Manual  
**Designed for later:** Spotify, Calendar, Browser, VS Code, YouTube, Notion, Slack  

Date ranges and hour buckets use the **browser time zone** (`?tz=Asia/Kolkata`).  
GitHub sync prefers the **Search API** (with a per-repo fallback) so a 90-day import is a handful of requests, not one per repository.

All sources normalize into a single `ActivityEvent` model with idempotent imports  
(`userId` + `source` + `externalId`).

---

## Features

- **GitHub OAuth** — sign-in and activity import (commits, PRs, issues)
- **Manual activities** — log learning, work, health, and more
- **Dashboard** — score, categories, trends, peak hours, recent events
- **Timeline** — chronological feed with filters and search
- **Analytics** — category donut, activity over time, day bars, hour heatmap
- **GitHub metrics** — commits, PRs, issues, repos, streaks (events ≠ hours)
- **AI insights** — structured analytics snapshot → validated observations
- **Date ranges** — today, week, month, and more
- **Dev seed** — ~30 days of realistic data for local demos

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn-style components, Recharts, Lucide |
| Database | PostgreSQL + Prisma ORM |
| Auth | Auth.js (NextAuth v5) — GitHub OAuth |
| AI | OpenAI API (optional; rule-based fallback included) |
| Tooling | pnpm workspaces · Turborepo · Vitest · Zod · Zustand |

Deploy targets: **Vercel** + **Neon / Supabase Postgres**.

---

## Monorepo

```text
life-dash/
├── apps/
│   └── web/                 # Next.js application
├── packages/
│   ├── db/                  # Prisma schema, client, seed
│   └── shared/              # Shared types, Zod schemas, constants
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

---

## Quick start

### Prerequisites

- Node.js 20+
- pnpm 10+
- PostgreSQL (local, Neon, or Supabase)

### 1. Clone & install

```bash
git clone https://github.com/chaitanyasaxena01/life-dash.git
cd life-dash
pnpm install
```

### 2. Environment

```bash
cp .env.example .env
cp .env packages/db/.env
cp .env apps/web/.env.local
```

Minimum configuration:

```env
DATABASE_URL="postgresql://USER@localhost:5432/life_dash?schema=public"
AUTH_SECRET="generate-with: openssl rand -base64 32"
AUTH_URL="http://localhost:3000"
DEV_BYPASS_AUTH="true"   # local only — skips OAuth
```

Optional GitHub OAuth (for real import + production auth):

```env
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

GitHub OAuth app callback URL:

```text
http://localhost:3000/api/auth/callback/github
```

Optional AI (LLM insights):

```env
OPENAI_API_KEY=
```

Without `OPENAI_API_KEY`, the app still generates **evidence-backed, rule-based** insights from your analytics snapshot.

### 3. Database

```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
```

### 4. Develop

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

With `DEV_BYPASS_AUTH=true` and seed data, you land on the dashboard as the seed user.

---

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start the web app |
| `pnpm build` | Production build |
| `pnpm typecheck` | TypeScript checks |
| `pnpm test` | Vitest unit tests |
| `pnpm lint` | ESLint |
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:push` | Push schema to the database |
| `pnpm db:seed` | Seed ~30 days of development activity |
| `pnpm db:studio` | Open Prisma Studio |

---

## Domain model

```ts
// All sources normalize into this shape
ActivityEvent {
  id, userId
  source        // "github" | "manual" | …
  type          // "commit" | "pull_request" | "issue" | "manual" | …
  category      // "coding" | "learning" | "work" | …
  title, description, url
  startedAt, endedAt, durationSeconds
  metadata      // source-specific JSON
  externalId    // stable id for idempotent sync
}
```

**Important:** GitHub commits are discrete **events**, not hours of coding. The UI never pretends commit count equals coding time.

### Activity score

A transparent 0–100 heuristic (not a “productivity score”):

```text
volume + active days + consistency + category diversity + recorded duration → clamp(0, 100)
```

Duration is a bonus only when `durationSeconds` exists (manual / timed sources).  
Missing duration is not a penalty. GitHub commits still count as events, not hours.

See `apps/web/src/domain/scoring/activityScore.ts`.

---

## AI insights

1. Aggregate an `AnalyticsSnapshot` from the event store  
2. Send **only** that summary to the model (never the raw DB)  
3. Validate the response with Zod  
4. Persist insights (no regen on every page load for the same snapshot)

---

## Deployment

1. Create a Neon (or Supabase) Postgres database  
2. Deploy `apps/web` to Vercel  
3. Set production env vars (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, GitHub OAuth, optional `OPENAI_API_KEY`)  
4. Run `pnpm db:migrate` (or `pnpm db:push`) against production  

Root directory for Vercel: `apps/web` (or configure monorepo build with Turbo).

---

## Roadmap

| Version | Focus |
|---------|--------|
| **V1** | GitHub + Manual · Dashboard · Analytics · AI insights |
| **V2** | Spotify · Google Calendar · YouTube · VS Code |
| **V3** | Browser extension · background sync · auto-categorization |
| **V4** | Weekly AI reports · natural-language queries |

---

## Security notes

- OAuth tokens stay server-side (Auth.js `Account` table)  
- API keys never ship to the client  
- Inputs validated with Zod  
- All queries scoped by authenticated `userId`  

---

## License

[MIT](./LICENSE) © Chaitanya Saxena
