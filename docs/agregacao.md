# Agregação, histórias e custo de IA

Tudo abaixo é **sem LLM**, exceto a tradução de títulos (cache permanente + limite diário).

| Recurso | Como usar |
|---|---|
| Saúde das fontes | Feeds com 3+ falhas seguidas entram em quarentena com backoff (30min → 24h). `GET /api/sources[?status=quarantined]` e painel *Status* |
| OPML | `GET /api/sources/opml` exporta; `POST /api/sources/opml` importa (`ADMIN_TOKEN`) |
| MCP | `POST /mcp`: ver [Agent plugin (MCP)](mcp.md) |
| Escritas | Feeds (`/api/news/feeds/*`), tópicos, `PATCH /api/financial/:id/dismiss` e envio manual ao Telegram exigem `ADMIN_TOKEN` (Bearer ou `x-admin-token`); em produção, sem o segredo, ficam fechadas. O painel pede o token uma vez e guarda no navegador. O webhook do Telegram só aceita updates com o `secret_token` derivado do token do bot. |
| RSS / JSON Feed | `/api/feed.xml` e `/api/feed.json` (`?scope=ai&category=&minScore=&limit=`), com link WebSub opcional |
| Digests 4h/dia/semana/mês | `GET /api/digests/{4h,daily,weekly,monthly}?format=json\|md\|txt\|script&scope=ai` — ranking por relevância já gravada + cobertura multi-fonte |
| Visão "Só IA" | `GET /api/news?scope=ai&minScore=6`; classificação por palavras-chave na ingestão |
| Push plugável | Discord, Slack, webhook, Apprise, ntfy (`NOTIFY_*`); `runners/runPeriodicDigest.ts <período>` para CronJob |
| Tradução | `GET /api/translate?lang=en&ids=...` — só títulos, cache em `article_translations`, `TRANSLATION_DAILY_LIMIT` |
| Podcast | `/api/podcast.xml` com TTS opcional (`TTS_API_URL`); no app, botão *Ouvir resumo* usa a voz do navegador (grátis) |
| Prompt por fonte | `PATCH /api/sources/:id {"promptHint": "..."}` — vira critério extra no prompt de relevância existente, sem chamada extra |
| MCP | tools `get_digest` e `get_source_health` (`FAST_NEWS_API_URL`) |

## Controle de custo de LLM
- Categorias de alto volume (`Papers` = arXiv, `GitHub Trending`) pulam resumo vetorial, tema e relevância e são limitadas a 15 itens por feed.
- Títulos obviamente lixo (horóscopo, cupom, sorteio…) recebem nota baixa localmente, sem modelo.
- `RELEVANCE_DAILY_LIMIT` limita a análise de relevância; `TRANSLATION_DAILY_LIMIT` e `TTS_DAILY_LIMIT` limitam os recursos novos.

## 🧬 Ingestão, mesma notícia em várias fontes e temas em alta

Nenhuma notícia é descartada por semelhança. A ingestão só pula duplicatas **exatas** (mesmo `guid`, mesma URL ou mesma URL canônica, sem `utm_*`/`fbclid`/fragmento). O que antes era cortado por similaridade de embedding agora é guardado e **agrupado numa história** (`news_stories`):

- **Agrupamento**: o vizinho mais próximo por embedding (cosseno ≥ `STORY_MATCH_THRESHOLD`, padrão 0,82, janela `STORY_WINDOW_HOURS`=72) define a história. Perto do limiar, a sobreposição de manchete desempata. Sem embedding (provedor fora do ar), o agrupamento cai para comparação lexical de manchetes. Artigos sem vetor ganham vetor e grupo na próxima rodada (`INGESTION_BACKFILL_BATCH`).
- **Imagens**: `media:content`/`media:thumbnail` (maior largura), `enclosure`, `<img>` do corpo e, por último, `og:image` da própria página (`INGESTION_OG_IMAGE_MAX` por rodada). Imagens ausentes são recuperadas depois; no front, uma história sem foto usa a de outra fonte.
- **Datas**: item sem data ou com data futura entra com a hora da coleta, em vez de sumir do feed. `MAX_ARTICLES_PER_FEED` subiu para 50.
- **API**: `GET /api/news?group=true` dobra a mesma história numa entrada (`source_count`, `also_in`) sem esconder nenhum membro; `GET /api/news/top` ranqueia histórias por nº de fontes com decaimento de 12 h; `GET /api/news/trends?hours=24` devolve termos em alta (surto entre duas janelas iguais, exigindo ≥ 2 fontes) e a participação por editoria.
- **UI**: bloco "Em alta agora" com foto e fontes por história, painel "Temas em alta" (clicar busca o termo), card com selo "N fontes" que expande os links de cada portal, e imagem em todo card, com placeholder quando a foto não carrega.

Capturas em [`docs/evidence/news-grouping/`](evidence/news-grouping).
