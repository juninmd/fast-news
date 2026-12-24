# Agent plugin (MCP)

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
