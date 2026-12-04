import type { AddressInfo } from "node:net";
import express from "express";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

const searchArticles = vi.fn(async () => ({ mode: "text", items: [] }));
vi.mock("../../services/articleSearch.js", () => ({ searchArticles }));
vi.mock("../../services/cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(async () => undefined),
}));
vi.mock("../../database/client.js", () => ({
	query: vi.fn(async () => ({ rows: [] })),
}));
vi.mock("../../database/sqliteStore.js", () => ({
	exportForRAG: vi.fn(() => []),
	getSqliteStats: vi.fn(() => ({})),
}));

const { ragRouter } = await import("./rag.js");

let server: ReturnType<ReturnType<typeof express>["listen"]>;
let base: string;

beforeAll(async () => {
	const app = express();
	app.use("/api/rag", ragRouter);
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => searchArticles.mockClear());

describe("query repetida em /search não derruba a rota", () => {
	it("?q=a&q=b → 400 sem consultar a busca", async () => {
		const res = await fetch(`${base}/api/rag/search?q=abcd&q=efgh`);
		expect(res.status).toBe(400);
		expect(searchArticles).not.toHaveBeenCalled();
	});
});
