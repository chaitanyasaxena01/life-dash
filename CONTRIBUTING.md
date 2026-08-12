# Contributing to Life Dashboard

Thanks for your interest in improving Life Dashboard.

## Development setup

1. Fork and clone the repository  
2. Install dependencies with `pnpm install`  
3. Copy `.env.example` → `.env`, `packages/db/.env`, and `apps/web/.env.local`  
4. Run `pnpm db:generate && pnpm db:migrate` (or `pnpm db:push`) `&& pnpm db:seed`  
5. Start the app with `pnpm dev`

## Before opening a PR

- [ ] `pnpm typecheck` passes  
- [ ] `pnpm test` passes  
- [ ] `pnpm lint` passes  
- [ ] New domain logic has unit tests where practical  
- [ ] No secrets (`.env`, tokens, keys) are committed  

## Architecture guidelines

- Prefer extending the **connector + normalize → ActivityEvent** pipeline over one-off tables per source  
- Keep domain logic under `apps/web/src/domain/`  
- Validate external and AI inputs with **Zod**  
- Never invent activity; AI must only use the analytics snapshot  
- Do not claim GitHub event counts equal coding hours  

## Commit style

Use clear, present-tense messages, for example:

```text
Add GitHub issue normalization
Fix activity score edge case for empty ranges
Docs: clarify seed user setup
```

## Scope

V1 intentionally supports **GitHub** and **Manual** only.  
If you want to add a new source, design it as an `ActivityConnector` that emits normalized events.
