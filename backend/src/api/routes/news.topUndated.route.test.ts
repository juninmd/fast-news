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

const query = vi.fn();
vi.mock("../../database/client.js", () => ({ query }));
vi.mock("../../services/cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(async () => undefined),
	cacheWrap: async (_k: string, _t: number, loader: () => Promise<unknown>) =>
		loader(),
	hashKey: (prefix: string, ...parts: unknown[]) =>
		`${prefix}:${JSON.stringify(parts)}`,
}));
vi.mock("../../services/articleSearch.js", () => ({
	searchArticles: vi.fn(async () => ({ items: [], mode: "text" })),
}));
vi.mock("../../services/twitterTrends.js", () => ({
	fetchLiveTwitterTrends: vi.fn(),
}));
vi.mock("../../services/trendsStore.js", () => ({ getTrends: vi.fn() }));
vi.mock("../../services/credibility.js", () => ({
	analyzeCredibility: vi.fn(),
}));
vi.mock("../../services/fullArticle.js", () => ({ fetchFullArticle: vi.fn() }));
vi.mock("../../config/env.js", () => ({
	config: { adminToken: "secret", nodeEnv: "production" },
}));

const { newsRouter } = await import("./news.js");
const { forwardAsyncErrors } = await import("../asyncErrors.js");

let server: ReturnType<ReturnType<typeof express>["listen"]>;
let base: string;

beforeAll(async () => {
	const app = express();
	app.use("/api/news", forwardAsyncErrors(newsRouter));
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => query.mockReset());

describe("/top com artigo sem data", () => {
	it("published_at nulo não vira 1970-01-01 (new Date(null))", async () => {
		query
			.mockResolvedValueOnce({
				rows: [
					{
						story_id: "s1",
						story_title: "Historia",
						story_summary: "resumo",
						last_updated_at: "2026-12-05T10:00:00Z",
						article_count: 1,
						source_count: 1,
					},
				],
			})
			.mockResolvedValueOnce({
				rows: [
					{
						story_id: "s1",
						id: "123e4567-e89b-12d3-a456-426614174000",
						title: "Sem data",
						summary: "x",
						content: "x",
						url: "https://ex.com/a",
						source: "Ex",
						outlet: "Ex",
						category: "Tech",
						company: null,
						published_at: null,
						image_url: null,
						importance_score: 5,
						fake_news_score: 1,
						political_bias: null,
						is_militant: false,
					},
				],
			});

		const res = await fetch(`${base}/api/news/top`);
		const body = await res.text();
		expect(res.status).toBe(200);
		expect(body).not.toContain("1970-01-01");
	});
});
