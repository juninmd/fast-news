<div align="center">

<img src="public/icon.svg" alt="Ícone do Fast News" width="88" height="88" />

# Fast News

**Suas fontes de notícia num lugar só: a mesma história de vários portais vira um card, e a IA resume o dia.**<br/>
São 238 fontes RSS padrão em português e inglês, app web, Android e iOS, e um jornal com quatro edições por dia.

[![Validate](https://img.shields.io/github/actions/workflow/status/juninmd/fast-news/validate.yml?branch=main&style=flat-square&label=validate)](https://github.com/juninmd/fast-news/actions/workflows/validate.yml)
[![SAST](https://img.shields.io/github/actions/workflow/status/juninmd/fast-news/sast.yml?branch=main&style=flat-square&label=sast)](https://github.com/juninmd/fast-news/actions/workflows/sast.yml)
[![O Fio](https://img.shields.io/badge/jornal-O_Fio-b3122f?style=flat-square)](https://juninmd.github.io/fast-news/)

[Tour](#-tour) · [Como rodar](#-como-rodar) · [Como funciona](#-como-funciona) · [MCP](#-mcp) · [Documentação](#-documentação)

<br/>

<img src=".github/assets/screenshots/home.png" alt="Tela Briefing: resumo do dia com as histórias mais cobertas e o número de fontes, ao lado dos temas em alta" width="860" />

</div>

## ✨ O que faz

- **Agrupa sem esconder.** A mesma notícia em vários portais vira uma história com o número de fontes e o link de cada uma.
- **Resume o dia.** Briefing das últimas 4 horas, dia, semana ou mês, que você lê ou ouve com a voz do navegador.
- **Mostra o que está subindo.** Temas em alta comparam a janela atual com a anterior e exigem pelo menos duas fontes.
- **Aponta sinais de credibilidade** em cada matéria, com a justificativa.
- **Vai até você.** Telegram, Web Push, Discord, Slack, ntfy, RSS, JSON Feed e podcast.
- **Continua útil sem IA.** Coleta, busca, tendências e digests funcionam sem modelo; a IA tem limites diários de uso.

## 🖼️ Tour

<table>
<tr>
<td width="50%"><img src=".github/assets/screenshots/feed.png" alt="Feed com abas de editorias e cards com tempo de leitura" /><br/><b>Feed</b><br/>24 editorias, filtros e teclado: <kbd>J</kbd>/<kbd>K</kbd> navega, <kbd>O</kbd> abre, <kbd>S</kbd> salva.</td>
<td width="50%"><img src=".github/assets/screenshots/leitor.png" alt="Leitor aberto sobre o feed, com relacionadas e botões de tamanho do texto e ouvir" /><br/><b>Leitor</b><br/>Tamanho do texto, leitura em voz alta e relacionadas.</td>
</tr>
<tr>
<td><img src=".github/assets/screenshots/palavras.png" alt="Roda de palavras com Natal em destaque, 24 menções em 11 portais" /><br/><b>Palavras</b><br/>Os termos do momento, com menções por hora e as matérias.</td>
<td><img src=".github/assets/screenshots/grafo.png" alt="Grafo de matérias ligadas por semelhança, coloridas por grupo de editorias" /><br/><b>Grafo</b><br/>Como as matérias das últimas 48 h se ligam.</td>
</tr>
<tr>
<td><img src=".github/assets/screenshots/historias.png" alt="Histórias com nível de impacto e quantidade de artigos" /><br/><b>Histórias</b><br/>Impacto, linha do tempo e artigos de cada assunto.</td>
<td><img src=".github/assets/screenshots/feed-claro.png" alt="Feed no tema claro" /><br/><b>Tema claro</b><br/>Segue o sistema ou a sua escolha.</td>
</tr>
</table>

| No celular | Leitor no celular | O Fio, o jornal |
| --- | --- | --- |
| <img src=".github/assets/screenshots/celular-hoje.png" alt="App no celular: tela Hoje" width="220" /> | <img src=".github/assets/screenshots/celular-leitor.png" alt="App no celular: matéria com Resumo IA" width="220" /> | <img src=".github/assets/screenshots/o-fio.png" alt="Edição da tarde do O Fio com a linha do tempo de uma história" width="380" /> |

<sub>App real com manchetes públicas de 24/12/2026. As capas coloridas são o substituto do app para matéria sem foto carregada.</sub>

## 🚀 Como rodar

Precisa de Node.js 22+, pnpm 10 (`corepack enable`) e Docker para o banco.

```bash
git clone https://github.com/juninmd/fast-news.git && cd fast-news
pnpm install                                     # front e pacotes
pnpm --dir backend install --ignore-workspace    # o backend tem lockfile próprio
cp backend/.env.example backend/.env             # revise as chaves antes de subir
docker compose up -d postgres redis              # PostgreSQL com pgvector e Redis
pnpm dev:api                                     # API em http://localhost:3001
pnpm dev                                         # app em http://localhost:5173 (outro terminal)
```

O banco é criado sozinho na primeira subida, já com as fontes padrão. Só `DATABASE_URL` é obrigatória.

> [!IMPORTANT]
> Defina `ADMIN_TOKEN` antes de expor a API: ele protege excluir fontes, importar OPML e enviar ao Telegram. Em produção, sem ele, essas rotas ficam fechadas.

IA, Telegram, avisos, agendamento e os demais ajustes: [docs/configuracao.md](docs/configuracao.md).

## 🧭 Como funciona

```mermaid
flowchart LR
  RSS["238 fontes RSS<br/>services/sources.ts"] --> ING["services/ingestion.ts<br/>só pula duplicata exata"]
  ING --> PG[("PostgreSQL + pgvector")]
  ING --> MATCH["services/storyMatch.ts<br/>agrupa em histórias"]
  MATCH --> PG
  LLM["LiteLLM<br/>resumo, tema, relevância"] <--> ING
  PG --> API["Express<br/>api/routes"]
  REDIS[("Redis<br/>cache e filas")] <--> API
  API --> WEB["React: web, PWA, Android, iOS"]
  API --> MCP["/mcp<br/>agentes de IA"]
  API --> OUT["RSS, digests, Telegram, push"]
  PG --> ED["runners/runEdition.ts"] --> FIO["O Fio<br/>GitHub Pages"]
```

- **Histórias**: o vizinho mais próximo por embedding define o grupo; sem embedding, a comparação é pelas palavras da manchete. [Detalhes](docs/agregacao.md).
- **O Fio**: cada edição vira um arquivo em `site/edicoes/`, sem banco nem API para ler. [Detalhes](docs/o-fio.md).

## 🔌 MCP

O app expõe em `/mcp` oito ferramentas somente leitura para agentes de IA: buscar notícias, últimas, detalhes, histórias em destaque, tendências, tópicos, saúde das fontes e edições. Fica desligado até você listar os logins do GitHub que podem usar. Como ligar e conectar: [docs/mcp.md](docs/mcp.md).

## 🧪 Desenvolvimento

```bash
pnpm exec biome check .                 # lint, igual ao CI (pnpm lint corrige os arquivos)
pnpm exec vitest run                    # testes do front e do backend
pnpm --dir backend exec tsc --noEmit    # tipos do backend
pnpm build                              # front em dist/
pnpm --dir backend build                # backend em backend/dist/
pnpm test:e2e                           # Playwright com API simulada
pnpm docs:dev                           # site do O Fio
pnpm mobile:apk                         # APK de teste (JDK 21 e ANDROID_HOME)
```

Mapa do código, regras e armadilhas: [AGENTS.md](AGENTS.md).

## 🚧 Limitações

- A credibilidade é uma estimativa de modelo, não uma checagem de fatos.
- Sem modelo configurado, não há resumo de IA nem análise de credibilidade.
- O APK publicado é de teste; loja exige assinatura própria.
- Imagens vêm dos portais: se o portal bloquear, aparece a capa colorida.

## 📚 Documentação

| Documento | O que tem |
| --- | --- |
| [Configuração](docs/configuracao.md) | variáveis de ambiente e o que cada workflow checa |
| [Agregação](docs/agregacao.md) | histórias, tendências, digests, feeds, OPML e custo de IA |
| [O Fio](docs/o-fio.md) | horários, publicação no GitHub Pages e envio ao Telegram |
| [MCP](docs/mcp.md) | ferramentas, autenticação e clientes |
| [Android e iOS](docs/mobile.md) | builds com Capacitor |
| [Desktop](desktop/README.md) | leitor em Tauri |
| [Segurança](SECURITY.md) | como avisar sobre uma falha |

## ⚖️ Licença

MIT. O arquivo `LICENSE` ainda não está no repositório.
