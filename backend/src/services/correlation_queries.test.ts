import { beforeEach, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn(async () => ({ rows: [] })));
vi.mock("../database/client.js", () => ({ query }));
vi.mock("./cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(),
}));
vi.mock("./correlation_logic.js", () => ({ SIMILARITY_THRESHOLD: 0.7 }));

import { getGlobalGraph, listActiveStories } from "./correlation_queries.js";

const calls = () => query.mock.calls as unknown as [string, unknown[]][];
beforeEach(() => query.mockClear());

// Feeds rarely declare "Política": the classifier writes it on the article.
it("finds stories and articles by the classified theme, like the feed does", async () => {
	await getGlobalGraph("Política");
	const themed = calls().filter(([, params]) => params.includes("Política"));
	expect(themed).toHaveLength(2);
	for (const [sql, params] of themed)
		expect(sql).toContain(
			`theme_category = $${params.indexOf("Política") + 1}`,
		);
});

it("does not filter when no editoria is asked", async () => {
	await listActiveStories(5);
	expect(calls()[0]?.[0]).not.toContain("theme_category");
	expect(calls()[0]?.[1]).toEqual([5]);
});
