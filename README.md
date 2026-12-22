# Fast News

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?logo=tailwind-css&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

> Plataforma de curadoria de notícias com inteligência artificial.

## 📝 Descrição

**Fast News** é uma plataforma moderna que agrega e resume notícias utilizando IA. Com agentes autônomos de curadoria, o sistema coleta conteúdo de diversas fontes RSS, processa com modelos de linguagem (via LiteLLM) e publica resumos inteligentes em uma interface web elegante.

## ✨ Funcionalidades

- Curadoria automatizada de notícias via agentes de IA
- Agregação de múltiplas fontes RSS
- Resumo inteligente com LLMs via LiteLLM
- Interface web responsiva com React + Tailwind
- Suporte a monorepo com workspaces

## 🛠️ Tech Stack

- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 (também empacotado como app Android/iOS via Capacitor)
- **Backend (`backend/`):** TypeScript, Express, PostgreSQL (pgvector), Redis/Bull, Qdrant opcional
- **IA:** Vercel AI SDK apontando só para o LiteLLM do cluster (API OpenAI)
- **Testes:** Vitest + Testing Library (unidade) e Playwright (`e2e/`)
- **Linting:** Biome
- **Site de edições:** VitePress (`site/`) publicado no GitHub Pages
- **Deploy:** imagem Docker no GHCR (`Dockerfile`)
- **Package Manager:** pnpm (monorepo com `packages/mcp` e `packages/shared`; `backend/` tem lockfile próprio)

## 📋 Requisitos

- Node.js 22+ (`.nvmrc` fixa v22, CI usa Node 22 e `engines` exige >= 22; o `Dockerfile` raiz usa `node:26`, o `backend/Dockerfile` usa `node:22`)
- pnpm 10.34.5 (fixado em `packageManager`; o CI ainda usa `pnpm@10.33.2` via corepack)
- Backend: PostgreSQL com pgvector e Redis (`docker compose up postgres redis` sobe os dois)
- Opcional: Ollama (IA/embeddings locais), Qdrant (`VECTOR_STORE`), JDK 21 + `ANDROID_HOME` (APK), Xcode (iOS)

## 🚀 Instalação

```bash
git clone https://github.com/juninmd/fast-news.git
cd fast-news
pnpm install                                 # raiz: front, packages/mcp, packages/shared
pnpm --dir backend install --ignore-workspace   # backend tem lockfile próprio (como no CI)
```

## ⚙️ Configuração

Copie `.env.example` para `.env` (raiz, usado pelo build do front — `VITE_API_URL` — e como referência) e `backend/.env.example` para `backend/.env` (lido pelo backend/runners/agente). Nunca versione `.env`; o workflow `Validate` falha se houver arquivo de segredo rastreado. Os pacotes `@juninmd/*` vêm do npm público (`@juninmd:registry=https://registry.npmjs.org/` em `.npmrc` e `backend/.npmrc`), sem token de registry. Variáveis principais (o catálogo completo está em `backend/src/config/env.ts`):

| Grupo | Variáveis |
|---|---|
| Servidor | `PORT` (padrão 3001), `PUBLIC_URL`, `ADMIN_TOKEN` |
| MCP | `MCP_ALLOWED_GITHUB_LOGINS` liga o `/mcp` ([agent plugin](#-agent-plugin-mcp), somente leitura) |
| Dados | `DATABASE_URL`, `REDIS_URL`, `VECTOR_STORE`, `QDRANT_URL`, `QDRANT_API_KEY` |
| IA (LiteLLM) | `LITELLM_BASE_URL` (ou o alias legado `OLLAMA_BASE_URL`), `OLLAMA_API_KEY`, `OLLAMA_MODEL`, `FAST_MODEL`, `ANALYSIS_MODEL`, `OLLAMA_EMBEDDING_MODEL`, `OLLAMA_EMBEDDING_BASE_URL` |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_IDS`, `TELEGRAM_ENABLED`, `TELEGRAM_BOT_MODE` |
| Web Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_MIN_RELEVANCE` (9), `PUSH_MAX_PER_RUN` (3) |
| Alerta de fonte | `SOURCE_ALERT_AFTER_FAILURES` (5; 0 desliga), enviado ao Telegram |
| Push | `DISCORD_WEBHOOK_URL`, `SLACK_WEBHOOK_URL`, `NOTIFY_WEBHOOK_URL`, `NTFY_URL`, `APPRISE_URL` |
| Agendamento | `CRON_INGESTION`, `CRON_DIGEST`, `CRON_LEARNING` |
| O Fio | `EDITION_DELIVERY_MODE`, `EDITION_PAGES_BASE_URL`, `EDITION_PAGES_REPOSITORY`, `EDITION_PAGES_TOKEN` |

## ▶️ Uso

```bash
pnpm dev:api        # API/backend (tsx watch, porta 3001)
pnpm dev            # front Vite; proxy de /api e /health para localhost:3001
pnpm news-agent     # agente de curadoria, uma execução
pnpm start-agent    # agente em loop
pnpm dev:mcp        # servidor MCP (@fast-news/mcp)
pnpm docs:dev       # site VitePress das edições
pnpm preview        # serve o build do front
```

Migrações do banco: `pnpm --dir backend db:migrate`.

## ✅ Testes, lint e build

```bash
pnpm test                            # Vitest (watch); use `pnpm exec vitest run` para uma passada
pnpm coverage                        # Vitest com cobertura
pnpm test:e2e                        # Playwright (e2e/)
pnpm exec biome check .              # lint (o CI usa este comando, sem --write)
pnpm lint                            # biome check --write (corrige arquivos)
pnpm build                           # build do front em dist/
pnpm --dir backend build             # tsc do backend
pnpm --dir backend test              # Vitest do backend
pnpm --dir backend exec tsc --noEmit # checagem de tipos (gate do CI)
pnpm docs:build                      # build do site VitePress
```

## 🖼️ Screenshot

![Fast News em desktop](docs/evidence/edition-full-coverage/desktop.png)

Mais capturas em `docs/evidence/` (`mobile/`, `news-grouping/`, `o-fio-pages-preview.png`).

## 🚦 Gates de CI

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

As actions de terceiros ficam fixadas por SHA de commit; os workflows internos usam `juninmd/base-actions/...@main`. Evidência da auditoria de guardrails: [`docs/evidence/base-actions-guardrails.png`](docs/evidence/base-actions-guardrails.png).

## 🔌 Agent plugin (MCP)

Este repositório é um [Agent Plugin](https://agent-plugins.org): `plugin.json` descreve o pacote e `mcp.json` aponta para o servidor MCP que o próprio app expõe em `/mcp` (Streamable HTTP, somente leitura).

| Ferramenta | O que responde |
|---|---|
| `search_news` | busca nas notícias dos últimos 30 dias |
| `latest_news` | últimas notícias, por categoria ou só IA |
| `get_article` | detalhes de um artigo pelo id |
| `top_stories` | histórias em destaque agora |
| `trends` | termos e tópicos em alta numa janela de horas |
| `list_topics` | tópicos acompanhados |
| `source_health` | estado de cada fonte RSS |
| `list_editions` | edições publicadas do O Fio |

**No servidor.** `MCP_ALLOWED_GITHUB_LOGINS` (logins do GitHub, separados por vírgula) liga o `/mcp`. Sem ela, o endpoint não existe.

**No Brain.** Em **Plugins**, cole `juninmd/fast-news`, revise e instale. O Brain usa o endereço interno do cluster e envia a identidade GitHub; não há token para configurar no plugin.

**Em outros clientes.** O servidor pede `Authorization: Bearer <token GitHub>` de um login da lista. Use um token fine-grained **sem nenhuma permissão**, porque ele só prova quem você é. No Claude Code:

```bash
claude mcp add --transport http fast-news https://fast-news.antonio-code.duckdns.org/mcp \
  --header "Authorization: Bearer $TOKEN_DE_IDENTIDADE"
```

Ao mudar ferramentas ou endereço, suba a `version` do `plugin.json`. O Brain só troca de versão depois de uma nova revisão.

## 🧩 Recursos de agregação (inspirados em awesome-ai-news)

Tudo abaixo é **sem LLM**, exceto a tradução de títulos (cache permanente + limite diário).

| Recurso | Como usar |
|---|---|
| Saúde das fontes | Feeds com 3+ falhas seguidas entram em quarentena com backoff (30min → 24h). `GET /api/sources[?status=quarantined]` e painel *Status* |
| OPML | `GET /api/sources/opml` exporta; `POST /api/sources/opml` importa (`ADMIN_TOKEN`) |
| MCP | `POST /mcp`: ver [Agent plugin (MCP)](#-agent-plugin-mcp) |
| Escritas | Feeds (`/api/news/feeds/*`), tópicos, `PATCH /api/financial/:id/dismiss` e envio manual ao Telegram exigem `ADMIN_TOKEN` (Bearer ou `x-admin-token`); em produção, sem o segredo, ficam fechadas. O painel pede o token uma vez e guarda no navegador. O webhook do Telegram só aceita updates com o `secret_token` derivado do token do bot. |
| RSS / JSON Feed | `/api/feed.xml` e `/api/feed.json` (`?scope=ai&category=&minScore=&limit=`), com link WebSub opcional |
| Digests 4h/dia/semana/mês | `GET /api/digests/{4h,daily,weekly,monthly}?format=json\|md\|txt\|script&scope=ai` — ranking por relevância já gravada + cobertura multi-fonte |
| Visão "Só IA" | `GET /api/news?scope=ai&minScore=6`; classificação por palavras-chave na ingestão |
| Push plugável | Discord, Slack, webhook, Apprise, ntfy (`NOTIFY_*`); `runners/runPeriodicDigest.ts <período>` para CronJob |
| Tradução | `GET /api/translate?lang=en&ids=...` — só títulos, cache em `article_translations`, `TRANSLATION_DAILY_LIMIT` |
| Podcast | `/api/podcast.xml` com TTS opcional (`TTS_API_URL`); no app, botão *Ouvir resumo* usa a voz do navegador (grátis) |
| Prompt por fonte | `PATCH /api/sources/:id {"promptHint": "..."}` — vira critério extra no prompt de relevância existente, sem chamada extra |
| MCP | tools `get_digest` e `get_source_health` (`FAST_NEWS_API_URL`) |

### Controle de custo de LLM
- Categorias de alto volume (`Papers` = arXiv, `GitHub Trending`) pulam resumo vetorial, tema e relevância e são limitadas a 15 itens por feed.
- Títulos obviamente lixo (horóscopo, cupom, sorteio…) recebem nota baixa localmente, sem modelo.
- `RELEVANCE_DAILY_LIMIT` limita a análise de relevância; `TRANSLATION_DAILY_LIMIT` e `TTS_DAILY_LIMIT` limitam os recursos novos.

## 🗞 O Fio: jornal digital

O backend gera quatro janelas editoriais (manhã, meio-dia, tarde e noite). O padrão compatível continua enviando resumo e HTML ao `TELEGRAM_CHAT_IDS`. O modo Pages gera um snapshot imutável, publica o jornal estático no GitHub Pages, verifica a edição e só então envia o resumo com o botão **Ler o jornal completo**. A página não consulta banco, API privada nem exige download.

No Telegram, a edição chega como uma **foto de capa** (cabeçalho + manchete + todos os veículos que deram o fato), um **álbum** com as próximas matérias que têm imagem e o resumo em texto com o restante (mercado, destaques, fio). O texto não repete o que as fotos já contaram; se o Telegram não conseguir baixar uma imagem, aquele bloco volta para o texto. A mesma notícia publicada em vários sites aparece uma vez, com os veículos agrupados. O jornal (HTML e página VitePress) mostra a foto da manchete e das matérias. A seção **Em alta no X** lista os assuntos do momento no Brasil (só o nome ao vivo e o link de busca no X, via GetDayTrends); se a fonte estiver fora do ar, a seção é omitida, sem tweets nem números inventados.

Qualidade do texto: os veículos aparecem pelo nome ("Folha de S.Paulo", não "Folha de S.Paulo - Esporte - Principal"); fontes citadas pelo modelo sem nenhum termo em comum com a matéria são descartadas; as linhas do **fio do dia** que falam do artigo em vez do fato ("o novo artigo confirma…") são trocadas pelo título da notícia e cortadas no fim da frase, não no meio; e títulos em inglês são traduzidos para o português.

| Edição | Disparo do CronJob / fechamento do backend | Cobre |
|---|---|---|
| Manhã | 06h05 / 06h | 20h do dia anterior até 06h |
| Meio-dia | 11h05 / 11h | 06h até 11h |
| Tarde | 15h05 / 15h | 11h até 15h |
| Noite | 20h05 / 20h | 15h até 20h |

No site, o leitor encontra:

- **Progresso de leitura** por edição (seções marcadas como lidas e "Continuar de…"), guardado só no navegador.
- **Avisos por assunto**: o botão **Assuntos** ao lado do sino escolhe seções ou palavras; a coluna `push_subscriptions.filters` guarda a escolha e `NULL` mantém o aviso de toda edição. Reversão: `ALTER TABLE push_subscriptions DROP COLUMN filters`.
- **Compartilhar** cada matéria (âncora do título) e prévia `og:`/`twitter:` por edição. `SITE_URL` (padrão `https://juninmd.github.io`) monta os links absolutos.
- **Busca** em `/busca`, que consulta `GET /api/news/search` (últimos 30 dias, todas as seções); a busca do topo continua cobrindo só os destaques.
- **RSS** em `feed.xml` (30 últimas edições), gerado no `buildEnd` do VitePress.

Os quatro horários e `America/Sao_Paulo` conferem com `app-charts/fast-news/cronjobs.yaml` no repositório local de infraestrutura. Isso valida o manifesto versionado, não o estado real do cluster.

```bash
cd backend && pnpm build
node dist/runners/runEdition.js manha   # ou: noite
```

A tabela `news_editions` impede envio duplicado em retentativas. `edition_snapshots` guarda o conteúdo editorial versionado, IDs persistentes das fontes e checksum; snapshots existentes não são substituídos silenciosamente.

Para gerar uma prévia estática sem contatar o Telegram:

```powershell
$env:EDITION_DELIVERY_MODE = 'pages_preview'
$env:EDITION_SITE_PREVIEW_DIR = 'D:\temp\o-fio-preview' # caminho absoluto dedicado
$env:EDITION_PAGES_BASE_URL = 'https://juninmd.github.io/fast-news'
node backend/dist/runners/runEdition.js noite
```

Para ativar a publicação e o botão no Telegram, configure `EDITION_DELIVERY_MODE=pages`, `EDITION_PAGES_BASE_URL`, `EDITION_PAGES_REPOSITORY=juninmd/fast-news` e `EDITION_PAGES_TOKEN` no backend (opcional: `EDITION_PAGES_BRANCH`, padrão `main`). O token precisa apenas de `Contents: write` neste repositório. Cada edição vira **um artigo markdown** (`site/edicoes/AAAA-MM-DD-<janela>.md`) commitado na branch `main`; o workflow `.github/workflows/pages.yml` compila o site [VitePress](https://vitepress.dev) (`site/`) e publica o resultado na branch `gh-pages`, servida pelo GitHub Pages (Settings → Pages → Deploy from a branch → `gh-pages` `/`), com arquivo, busca e navegação entre edições. O token deve ser um PAT (commits feitos com o `GITHUB_TOKEN` padrão não disparam workflows). Em modo `pages`, uma falha de commit ou verificação HTTP não silencia o Telegram: a edição segue com resumo e arquivo HTML (sem o botão) e o processo sai com código 1 para alertar; o snapshot fica marcado como falha de publicação. Um artigo publicado é imutável. Para ver o site localmente: `pnpm docs:dev`. Para publicar no site as edições antigas já guardadas no banco (idempotente): `node dist/runners/runPagesBackfill.js` no backend, com as mesmas variáveis `EDITION_PAGES_*`.

`EDITION_DELIVERY_MODE=legacy_document` mantém o fluxo anterior. Variáveis opcionais: `EDITION_MAX_HEADLINES` (350), `EDITION_PER_SOURCE` (12), `EDITION_EXCLUDED_CATEGORIES` (`Gaming,Games,Anime`), `EDITION_AI_TIMEOUT_MS` (300000). Os CronJobs ficam em `app-charts/fast-news/cronjobs.yaml`, fora deste repositório.

Validação focada do backend: `pnpm --dir backend build` e `pnpm --dir backend test`. Os limites `EDITION_MAX_HEADLINES` e `EDITION_PER_SOURCE` controlam somente o material enviado à IA. As demais notícias elegíveis da janela entram nas editorias como matérias complementares com título, trecho e link original, sem nova curadoria de IA (só a tradução dos títulos e trechos em inglês, limitada a 150 itens e 3 minutos por edição; o que falha na validação, como número alterado, fica no original). A montagem preserva essas matérias além do limite editorial de três por seção e informa quantas notícias foram representadas ou descartadas pela sanitização. No Pages, as editorias são divididas em páginas de até 100 matérias, mantendo a capa na primeira página, navegação entre páginas e busca na página atual. O publicador verifica todas as páginas antes de liberar o link para o Telegram. Snapshots históricos permanecem inalterados. O agrupamento semântico, a priorização editorial auditada e a recuperação de toda notícia atrasada continuam pendentes.

## 🧬 Ingestão, mesma notícia em várias fontes e temas em alta

Nenhuma notícia é descartada por semelhança. A ingestão só pula duplicatas **exatas** (mesmo `guid`, mesma URL ou mesma URL canônica, sem `utm_*`/`fbclid`/fragmento). O que antes era cortado por similaridade de embedding agora é guardado e **agrupado numa história** (`news_stories`):

- **Agrupamento**: o vizinho mais próximo por embedding (cosseno ≥ `STORY_MATCH_THRESHOLD`, padrão 0,82, janela `STORY_WINDOW_HOURS`=72) define a história. Perto do limiar, a sobreposição de manchete desempata. Sem embedding (provedor fora do ar), o agrupamento cai para comparação lexical de manchetes. Artigos sem vetor ganham vetor e grupo na próxima rodada (`INGESTION_BACKFILL_BATCH`).
- **Imagens**: `media:content`/`media:thumbnail` (maior largura), `enclosure`, `<img>` do corpo e, por último, `og:image` da própria página (`INGESTION_OG_IMAGE_MAX` por rodada). Imagens ausentes são recuperadas depois; no front, uma história sem foto usa a de outra fonte.
- **Datas**: item sem data ou com data futura entra com a hora da coleta, em vez de sumir do feed. `MAX_ARTICLES_PER_FEED` subiu para 50.
- **API**: `GET /api/news?group=true` dobra a mesma história numa entrada (`source_count`, `also_in`) sem esconder nenhum membro; `GET /api/news/top` ranqueia histórias por nº de fontes com decaimento de 12 h; `GET /api/news/trends?hours=24` devolve termos em alta (surto entre duas janelas iguais, exigindo ≥ 2 fontes) e a participação por editoria.
- **UI**: bloco "Em alta agora" com foto e fontes por história, painel "Temas em alta" (clicar busca o termo), card com selo "N fontes" que expande os links de cada portal, e imagem em todo card, com placeholder quando a foto não carrega.

Capturas em [`docs/evidence/news-grouping/`](docs/evidence/news-grouping).

## 📱 App Android / iOS (Capacitor)

O mesmo front React roda como app nativo via [Capacitor](https://capacitorjs.com) (`appId` `com.juninmd.fastnews`). Dentro do app, as chamadas `/api/*` e `/health` são reescritas por `src/apiBase.js` para a API publicada (`https://fast-news.antonio-code.duckdns.org`; sobrescreva com `VITE_API_URL` no build).

```bash
pnpm mobile:apk      # build web + sync + APK debug (precisa de JDK 21 e ANDROID_HOME)
                     # -> android/app/build/outputs/apk/debug/app-debug.apk
pnpm mobile:android  # abre no Android Studio
pnpm mobile:ios      # abre no Xcode (somente macOS)
```

Em telas estreitas (até 767 px) e no app nativo o front usa o shell mobile em `src/mobile/`: barra inferior (Hoje, Em alta, Buscar, Salvos), leitor em tela cheia, filtros em folha inferior e botão voltar do Android tratado. Telas largas mantêm o layout desktop (`src/AppNeo.tsx`). Fontes embutidas (Bricolage Grotesque, Manrope, JetBrains Mono), então funcionam offline.

O workflow `.github/workflows/mobile.yml` gera o APK como artefato e valida o build iOS no simulador. APK de exemplo e capturas de tela em [`docs/evidence/mobile/`](docs/evidence/mobile). O APK é *debug* (chave de debug); para a loja, configure um keystore de release e, no iOS, o time de assinatura no Xcode.

## 📜 Licença

MIT
