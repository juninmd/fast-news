import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express, { type Request, type Response, type Router } from "express";
import { z } from "zod";
import {
	createGithubVerifier,
	type FetchLike,
	requireGithubLogin,
} from "./githubAuth.js";

/**
 * Servidor MCP (Streamable HTTP, stateless) do fast-news, montado em /mcp.
 *
 * As tools são uma camada fina e SOMENTE LEITURA sobre a API REST pública do próprio
 * backend (mesmas regras, cache e validação das rotas). Nada de escrita é exposto.
 */
const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
const MAX_TEXT = 60_000;

export type ApiGet = (path: string) => Promise<unknown>;

export function loopbackApi(
	port: number,
	fetchImpl: FetchLike = fetch,
): ApiGet {
	return async (path) => {
		const res = await fetchImpl(`http://127.0.0.1:${port}${path}`, {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(30_000),
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) {
			const msg = (body as { error?: string }).error ?? `HTTP ${res.status}`;
			throw new Error(msg);
		}
		return body;
	};
}

function asText(data: unknown) {
	let text = JSON.stringify(data, null, 1);
	if (text.length > MAX_TEXT) text = `${text.slice(0, MAX_TEXT)}\n…[truncado]`;
	return { content: [{ type: "text" as const, text }] };
}

function qs(
	params: Record<string, string | number | boolean | undefined>,
): string {
	const sp = new URLSearchParams();
	for (const [k, v] of Object.entries(params))
		if (v !== undefined && v !== "") sp.set(k, String(v));
	const s = sp.toString();
	return s ? `?${s}` : "";
}

export function buildMcpServer(api: ApiGet): McpServer {
	const server = new McpServer({ name: "fast-news", version: "1.0.0" });

	server.registerTool(
		"search_news",
		{
			title: "Buscar notícias",
			description: "Busca semântica/textual nas notícias dos últimos 30 dias.",
			inputSchema: { query: z.string().min(3).max(200) },
			annotations: READ_ONLY,
		},
		async ({ query }) =>
			asText(await api(`/api/news/search${qs({ q: query })}`)),
	);

	server.registerTool(
		"latest_news",
		{
			title: "Últimas notícias",
			description:
				"Lista as notícias mais recentes, opcionalmente por categoria ou só IA.",
			inputSchema: {
				category: z.string().max(60).optional(),
				limit: z.number().int().min(1).max(50).optional(),
				ai_only: z.boolean().optional(),
			},
			annotations: READ_ONLY,
		},
		async ({ category, limit, ai_only }) =>
			asText(
				await api(
					`/api/news${qs({ category, limit: limit ?? 20, group: true, scope: ai_only ? "ai" : undefined })}`,
				),
			),
	);

	server.registerTool(
		"get_article",
		{
			title: "Artigo",
			description: "Detalhes de um artigo pelo id.",
			inputSchema: { id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/) },
			annotations: READ_ONLY,
		},
		async ({ id }) => asText(await api(`/api/news/${encodeURIComponent(id)}`)),
	);

	server.registerTool(
		"top_stories",
		{
			title: "Principais histórias",
			description: "Histórias em destaque agora (agrupadas entre veículos).",
			inputSchema: {},
			annotations: READ_ONLY,
		},
		async () => asText(await api("/api/news/top")),
	);

	server.registerTool(
		"trends",
		{
			title: "Tendências",
			description: "Termos e tópicos em alta numa janela de horas.",
			inputSchema: { hours: z.number().int().min(1).max(168).optional() },
			annotations: READ_ONLY,
		},
		async ({ hours }) =>
			asText(await api(`/api/news/trends${qs({ hours: hours ?? 24 })}`)),
	);

	server.registerTool(
		"list_topics",
		{
			title: "Tópicos",
			description: "Tópicos acompanhados pelo fast-news.",
			inputSchema: {},
			annotations: READ_ONLY,
		},
		async () => asText(await api("/api/topics")),
	);

	server.registerTool(
		"source_health",
		{
			title: "Saúde das fontes",
			description: "Estado de cada fonte RSS (ok, falhando, parada) e resumo.",
			inputSchema: { status: z.string().max(30).optional() },
			annotations: READ_ONLY,
		},
		async ({ status }) => asText(await api(`/api/sources${qs({ status })}`)),
	);

	server.registerTool(
		"list_editions",
		{
			title: "Edições",
			description: "Edições publicadas do jornal O Fio.",
			inputSchema: {},
			annotations: READ_ONLY,
		},
		async () => asText(await api("/api/editions")),
	);

	return server;
}

export interface McpRouterOptions {
	allowedLogins: Set<string>;
	api: ApiGet;
	fetchImpl?: FetchLike;
}

/** Router de /mcp: auth GitHub + um servidor MCP stateless por requisição. */
export function createMcpRouter(opts: McpRouterOptions): Router {
	const router = express.Router();
	router.use(express.json({ limit: "1mb" }));
	router.use(
		requireGithubLogin(
			createGithubVerifier(opts.allowedLogins, opts.fetchImpl),
		),
	);

	router.post("/", async (req: Request, res: Response) => {
		const server = buildMcpServer(opts.api);
		const transport = new StreamableHTTPServerTransport({
			sessionIdGenerator: undefined,
		});
		res.on("close", () => {
			void transport.close();
			void server.close();
		});
		try {
			await server.connect(transport);
			await transport.handleRequest(req, res, req.body);
		} catch (err) {
			console.error("[mcp] request failed:", (err as Error).message);
			if (!res.headersSent)
				res.status(500).json({
					jsonrpc: "2.0",
					error: { code: -32603, message: "Internal error" },
					id: null,
				});
		}
	});

	// Stateless: sem stream GET nem encerramento de sessão.
	const notAllowed = (_req: Request, res: Response) =>
		res
			.status(405)
			.set("Allow", "POST")
			.json({
				jsonrpc: "2.0",
				error: { code: -32000, message: "Method not allowed." },
				id: null,
			});
	router.get("/", notAllowed);
	router.delete("/", notAllowed);
	return router;
}
