# AGENTS.md

Fast News: AI-curated news. React front, Express/TypeScript backend with RSS ingestion, the "O Fio" newspaper (VitePress in `site/`), and Capacitor mobile apps. UI text, commit subjects and PRs are in pt-BR; code and comments may be either.

## Commands

```bash
pnpm install && pnpm --dir backend install --ignore-workspace   # two lockfiles
pnpm dev:api                              # backend on 3001; needs DATABASE_URL (Postgres + pgvector) and Redis
pnpm dev                                  # front on 5173, proxies /api and /health to 3001
pnpm exec biome check .                   # lint (CI gate). `pnpm lint` rewrites files
pnpm exec vitest run                      # all tests, backend/src included. `pnpm test` is watch mode
pnpm exec vitest run path/to/file.test.ts # one file
pnpm --dir backend exec tsc --noEmit      # backend types (CI gate); the front has no type check
pnpm build && pnpm --dir backend build
pnpm test:e2e                             # Playwright, API mocked in e2e/fixtures.ts
```

## Where things live

- `src/AppNeo.tsx`: desktop shell and views. `src/mobile/`: phone shell (up to 767 px and native). A UI change usually needs both.
- `src/lib/categories.ts`: the one list of editorias. Keys must match `backend/src/services/themeClassification.ts`, accents included.
- `src/apiBase.js`: rewrites `/api` calls in the native app (string, `URL` or `Request`) and gives up on a GET without an answer after 60 s.
- `backend/src/api/routes/`: endpoints. Writes go through `requireAdmin`.
- `backend/src/services/`: `ingestion.ts`, `storyMatch.ts` (grouping), `sources.ts` (default feeds), `trends.ts`, `telegram*.ts`, `llmBudget.ts`.
- `backend/src/config/env.ts`: every env var and its default.
- `backend/src/database/schema.sql`: runs on every boot. Keep it idempotent and note the rollback above each change.
- `backend/src/mcp/`: the `/mcp` server. When tools or the URL change, bump `version` in `plugin.json` and update `docs/mcp.md`. `packages/mcp` is a separate stdio server.
- `backend/src/editions/` and `runners/runEdition.ts` build O Fio; `site/` renders it.
- `desktop/`: Tauri app with its own `AGENTS.md` and bun.

## Rules

- Never edit `site/edicoes/*`: published editions are immutable and committed by the backend.
- Never commit `.env`, tokens or keys. Do not edit lockfiles by hand; use pnpm, not npm.
- Do not call real Telegram, LLM or feeds in tests; mock them.
- New LLM calls need a daily limit (`llmBudget.ts`) and a path that works without a model.

## Gotchas

- `syncDefaultFeeds` re-inserts missing default feeds on every boot, except the ones recorded in `removed_feeds`.
- `category` comes from the feed and `theme_category` from the classifier; filters must accept either.
- An article may have no `published_at`. Do not replace it with "now" on screen.
- `pnpm docs:build` renders every edition and needs a lot of memory. Use `pnpm docs:dev` to check one page.
- Node and pnpm versions differ between CI, Docker and `package.json`. Check the file you touch.
- Merging to `main` publishes the Docker image, except for `site/`, `docs/`, `e2e/` and `*.md`. Changes in `site/` publish the newspaper.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.
