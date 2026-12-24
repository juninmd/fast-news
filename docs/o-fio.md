# O Fio: jornal digital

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
