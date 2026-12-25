# Configuração

Copie `.env.example` para `.env` (raiz, usado pelo build do front — `VITE_API_URL` — e como referência) e `backend/.env.example` para `backend/.env` (lido pelo backend/runners/agente). Nunca versione `.env`; o workflow `Validate` falha se houver arquivo de segredo rastreado. Os pacotes `@juninmd/*` vêm do npm público (`@juninmd:registry=https://registry.npmjs.org/` em `.npmrc` e `backend/.npmrc`), sem token de registry. Variáveis principais (o catálogo completo está em `backend/src/config/env.ts`):

| Grupo | Variáveis |
|---|---|
| Servidor | `PORT` (padrão 3001), `PUBLIC_URL`, `ADMIN_TOKEN` |
| MCP | `MCP_ALLOWED_GITHUB_LOGINS` liga o `/mcp` ([agent plugin](mcp.md), somente leitura) |
| Dados | `DATABASE_URL`, `REDIS_URL`, `VECTOR_STORE`, `QDRANT_URL`, `QDRANT_API_KEY` |
| IA (LiteLLM) | `LITELLM_BASE_URL` (ou o alias legado `OLLAMA_BASE_URL`), `OLLAMA_API_KEY`, `OLLAMA_MODEL`, `FAST_MODEL`, `ANALYSIS_MODEL`, `OLLAMA_EMBEDDING_MODEL`, `OLLAMA_EMBEDDING_BASE_URL` |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_IDS`, `TELEGRAM_ENABLED`, `TELEGRAM_BOT_MODE` |
| Web Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_MIN_RELEVANCE` (9), `PUSH_MAX_PER_RUN` (3) |
| Alerta de fonte | `SOURCE_ALERT_AFTER_FAILURES` (5; 0 desliga), enviado ao Telegram |
| Push | `DISCORD_WEBHOOK_URL`, `SLACK_WEBHOOK_URL`, `NOTIFY_WEBHOOK_URL`, `NTFY_URL`, `APPRISE_URL` |
| Agendamento | `CRON_INGESTION`, `CRON_DIGEST`, `CRON_LEARNING` |
| O Fio | `EDITION_DELIVERY_MODE`, `EDITION_PAGES_BASE_URL`, `EDITION_PAGES_REPOSITORY`, `EDITION_PAGES_TOKEN` |

## Gates de CI

| Workflow | Quando | O que checa |
|---|---|---|
| `validate.yml` (Validate) | PR e push em `main` (ignora `site/`, `docs/`, `**.md`) | Reusable `juninmd/base-actions/.github/workflows/reusable-validate.yml@main` (`test:ci`) + check local: segredos rastreados, `biome check .`, `vitest run --coverage` com piso de cobertura, `tsc --noEmit` no backend. Job `e2e` (Playwright + axe, API mockada) |
| `docker-build.yml` (Docker Build (PR)) | PR (ignora `site/`, `docs/`, `e2e/`, `**.md`) | Build da imagem sem push |
| `deploy.yml` (Deploy) | push em `main` (ignora `site/`, `docs/`, `e2e/`, `**.md`) | Build e push da imagem no GHCR |
| `security.yml` (Security Scan) | push em `main` e manual | Reusable `reusable-security-scan.yml@main` (Gitleaks + TruffleHog no histórico) |
| `sast.yml` (SAST) | PR, push em `main` e manual | Reusable `reusable-sast.yml@main` (TruffleHog, Trivy, Semgrep, zizmor; `fail-semgrep: false`) |
| `comments-scan.yml` (Comments Scan) | issues, comentários, reviews e manual | Reusable `reusable-comments-scan.yml@main` (segredos em issues/PRs/comentários) |
| `mobile.yml` (Mobile) | tags `v*` e manual | Gera APK debug como artefato; valida build iOS no simulador |
| `lighthouse.yml` (Lighthouse) | tags `v*` e manual | Build + Lighthouse CI com budgets em `lighthouserc.json` |
| `pages.yml` (Pages) | push em `main` (`site/`, `package.json`, lockfile) e manual | Compila o VitePress e publica na branch `gh-pages` |
| `release-drafter.yml` (Release Drafter) | push em `main` e manual | Atualiza o rascunho de release |

As actions de terceiros ficam fixadas por SHA de commit; os workflows internos usam `juninmd/base-actions/...@main`. Evidência da auditoria de guardrails: [`docs/evidence/base-actions-guardrails.png`](evidence/base-actions-guardrails.png).
