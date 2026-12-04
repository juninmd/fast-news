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

describe("limit inválido na busca RAG não chega ao banco", () => {
	it("limit não numérico cai no padrão (10), não NaN", async () => {
		const res = await fetch(`${base}/api/rag/search?q=inteligencia&limit=abc`);
		expect(res.status).toBe(200);
		expect(searchArticles).toHaveBeenCalledWith(
			"inteligencia",
			expect.objectContaining({ limit: 10 }),
		);
	});

	it("limit negativo cai no padrão (10)", async () => {
		await fetch(`${base}/api/rag/search?q=inteligencia&limit=-5`);
		expect(searchArticles).toHaveBeenCalledWith(
			"inteligencia",
			expect.objectContaining({ limit: 10 }),
		);
	});

	it("limit acima do teto é limitado a 50", async () => {
		await fetch(`${base}/api/rag/search?q=inteligencia&limit=9999`);
		expect(searchArticles).toHaveBeenCalledWith(
			"inteligencia",
			expect.objectContaining({ limit: 50 }),
		);
	});
});
