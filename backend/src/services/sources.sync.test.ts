import { beforeEach, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
vi.mock("../database/client.js", () => ({ query }));
vi.mock("../config/env.js", () => ({ config: {} }));

import { FEED_SOURCES, syncDefaultFeeds } from "./sources.js";

beforeEach(() =>
	query.mockReset().mockResolvedValue({ rows: [], rowCount: 0 }),
);

it("seeds every source in one statement, not one per feed", async () => {
	await syncDefaultFeeds();
	const inserts = query.mock.calls.filter(([sql]) => /INSERT/.test(sql));
	expect(inserts).toHaveLength(1);
	const [sql, [names, urls, categories, companies]] = inserts[0] as [
		string,
		(string | null)[][],
	];
	// An existing feed keeps the reader's on/off choice.
	expect(sql).toContain("ON CONFLICT (url) DO NOTHING");
	expect(urls).toHaveLength(FEED_SOURCES.length);
	for (const column of [names, categories, companies])
		expect(column).toHaveLength(FEED_SOURCES.length);
	const i = FEED_SOURCES.findIndex((s) => !s.company);
	if (i >= 0) {
		expect(names?.[i]).toBe("Fonte");
		expect(companies?.[i]).toBeNull();
	}
});

it("does not bring back a default source the reader removed", async () => {
	await syncDefaultFeeds();
	const [sql] = query.mock.calls.find(([text]) => /INSERT/.test(text)) ?? [];
	expect(sql).toMatch(
		/NOT EXISTS \(SELECT 1 FROM removed_feeds r WHERE r\.url = s\.url\)/,
	);
});
