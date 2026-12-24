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
const searchArticles = vi.fn(async () => ({ items: [], mode: "text" }));
vi.mock("../../services/articleSearch.js", () => ({ searchArticles }));
vi.mock("../../services/twitterTrends.js", () => ({
	fetchLiveTwitterTrends: vi.fn(),
}));
vi.mock("../../services/trendsStore.js", () => ({ getTrends: vi.fn() }));
vi.mock("../../services/credibility.js", () => ({
	analyzeCredibility: vi.fn(),
}));
vi.mock("../../services/fullArticle.js", () => ({ fetchFullArticle: vi.fn() }));
vi.mock("../../services/topStories.js", () => ({
	composeTopStories: vi.fn(),
	toExcerpt: vi.fn(),
}));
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
	app.use(
		(
			_e: Error,
			_q: express.Request,
			res: express.Response,
			_n: express.NextFunction,
		) => {
			res.status(500).json({ error: "Internal server error" });
		},
	);
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => {
	query.mockReset();
	query.mockResolvedValue({ rows: [] });
	searchArticles.mockClear();
});

describe("query strings repetidas (?q=a&q=b) não derrubam a rota", () => {
	it("/search com q repetido → 400, sem consultar o banco", async () => {
		const res = await fetch(`${base}/api/news/search?q=abcd&q=efgh`);
		expect(res.status).toBe(400);
		expect(searchArticles).not.toHaveBeenCalled();
	});

	it("/ com category repetido ignora o filtro em vez de mandar array ao SQL", async () => {
		const res = await fetch(`${base}/api/news?category=a&category=b`);
		expect(res.status).toBe(200);
		const params = query.mock.calls[0]?.[1] as unknown[];
		expect(params.some((p) => Array.isArray(p))).toBe(false);
	});
});

describe("filtros do feed chegam ao banco", () => {
	const paramsOf = async (qs: string) => {
		await fetch(`${base}/api/news?${qs}`);
		return query.mock.calls[0] as [string, unknown[]];
	};

	it("empresa filtra pela coluna company", async () => {
		const [sql, params] = await paramsOf("company=Google");
		expect(sql).toContain("na.company = ANY");
		expect(params).toContainEqual(["Google"]);
	});

	it.each(["left", "right"])(
		"viés %s inclui o extremo do mesmo lado",
		async (side) => {
			const [, params] = await paramsOf(`politicalBias=${side}`);
			expect(params).toContainEqual([side, `far_${side}`]);
		},
	);
});

describe("tempo de leitura", () => {
	it("devolve word_count do banco no feed", async () => {
		query.mockResolvedValue({
			rows: [
				{
					id: "123e4567-e89b-12d3-a456-426614174000",
					title: "t",
					published_at: "2026-12-01T09:00:00.123Z",
					cursor_ts: "2026-12-01 09:00:00.123456+00",
					members: null,
					cover_image: null,
					content: null,
					summary: null,
					word_count: 650,
				},
			],
		});
		const body = await (await fetch(`${base}/api/news`)).json();
		expect(body.articles[0].word_count).toBe(650);
		const [sql] = query.mock.calls[0] as [string, unknown[]];
		expect(sql).toContain("na.word_count");
	});
});

describe("paginação por cursor", () => {
	it("cursor forjado → 400 sem consultar o banco", async () => {
		const res = await fetch(`${base}/api/news?cursor=zzz`);
		expect(res.status).toBe(400);
		expect(query).not.toHaveBeenCalled();
	});

	it("cursor válido vira keyset (sem OFFSET) e a última linha gera nextCursor", async () => {
		const id = "123e4567-e89b-12d3-a456-426614174000";
		const cursor = Buffer.from(
			JSON.stringify(["2026-12-01 10:00:00.5+00", id]),
		).toString("base64url");
		const row = (n: string) => ({
			id: `123e4567-e89b-12d3-a456-42661417400${n}`,
			title: "t",
			cursor_ts: "2026-12-01 09:00:00.123456+00",
			published_at: "2026-12-01T09:00:00.123Z",
			members: null,
			cover_image: null,
			content: null,
			summary: null,
		});
		query.mockResolvedValue({ rows: [row("1"), row("2")] });
		const res = await fetch(`${base}/api/news?limit=1&cursor=${cursor}`);
		const body = await res.json();
		const [sql, params] = query.mock.calls[0] as [string, unknown[]];
		expect(params[1]).toBe(0);
		expect(params).toContain("2026-12-01 10:00:00.5+00");
		expect(sql).toContain("::timestamptz");
		expect(body.articles).toHaveLength(1);
		expect(body.articles[0].cursor_ts).toBeUndefined();
		expect(decodeURIComponent(body.nextCursor)).toBeTruthy();
		expect(
			JSON.parse(Buffer.from(body.nextCursor, "base64url").toString()),
		).toEqual(["2026-12-01 09:00:00.123456+00", row("1").id]);
	});

	it("última página não devolve nextCursor", async () => {
		query.mockResolvedValue({ rows: [] });
		const body = await (await fetch(`${base}/api/news`)).json();
		expect(body.nextCursor).toBeNull();
	});
});
