import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import express from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createGithubVerifier, parseAllowedLogins } from "./githubAuth.js";
import { createMcpRouter } from "./server.js";

const githubFetch = vi.fn(async (_url: string, init: RequestInit) => {
	const auth = new Headers(init.headers).get("authorization");
	if (auth === "Bearer good") return Response.json({ login: "JuninMD" });
	if (auth === "Bearer other") return Response.json({ login: "intruso" });
	return new Response("{}", { status: 401 });
});
const api = vi.fn(async (path: string) => ({ path }));

let server: Server;
let url: URL;

beforeAll(async () => {
	const app = express();
	app.use(
		"/mcp",
		createMcpRouter({
			allowedLogins: parseAllowedLogins("juninmd"),
			api,
			fetchImpl: githubFetch,
		}),
	);
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	url = new URL(
		`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`,
	);
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function connect(token: string) {
	const client = new Client({ name: "test", version: "1" });
	await client.connect(
		new StreamableHTTPClientTransport(url, {
			requestInit: { headers: { Authorization: `Bearer ${token}` } },
		}),
	);
	return client;
}

describe("fast-news MCP", () => {
	it("rejects missing, invalid and non-allowlisted tokens", async () => {
		const none = await fetch(url, { method: "POST", body: "{}" });
		expect(none.status).toBe(401);
		expect(none.headers.get("www-authenticate")).toContain("Bearer");
		for (const token of ["bad", "other"]) {
			const res = await fetch(url, {
				method: "POST",
				headers: { Authorization: `Bearer ${token}` },
				body: "{}",
			});
			expect(res.status).toBe(401);
		}
	});

	it("lists only read-only tools and proxies to the REST API", async () => {
		const client = await connect("good");
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name).sort()).toEqual([
			"get_article",
			"latest_news",
			"list_editions",
			"list_topics",
			"search_news",
			"source_health",
			"top_stories",
			"trends",
		]);
		expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);

		const res = await client.callTool({
			name: "search_news",
			arguments: { query: "eleições 2026" },
		});
		expect(api).toHaveBeenCalledWith(
			"/api/news/search?q=elei%C3%A7%C3%B5es+2026",
		);
		expect(JSON.stringify(res.content)).toContain("/api/news/search");

		await client.callTool({
			name: "latest_news",
			arguments: { ai_only: true, limit: 5 },
		});
		expect(api).toHaveBeenLastCalledWith(
			"/api/news?limit=5&group=true&scope=ai",
		);

		const bad = await client.callTool({
			name: "get_article",
			arguments: { id: "../../etc" },
		});
		expect(bad.isError).toBe(true);
		await client.close();
	});

	it("only GET-validates GitHub once per token (cache)", async () => {
		const fetchImpl = vi.fn(async () => Response.json({ login: "juninmd" }));
		const loginFor = createGithubVerifier(new Set(["juninmd"]), fetchImpl);
		expect(await loginFor("t")).toBe("juninmd");
		expect(await loginFor("t")).toBe("juninmd");
		expect(fetchImpl).toHaveBeenCalledTimes(1);
		expect(await loginFor("")).toBeNull();
	});

	it("fails closed on network errors", async () => {
		const loginFor = createGithubVerifier(new Set(["juninmd"]), async () => {
			throw new Error("offline");
		});
		expect(await loginFor("t")).toBeNull();
	});
});
