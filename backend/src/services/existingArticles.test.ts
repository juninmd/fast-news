import { describe, expect, it, vi } from "vitest";
import { findExistingArticles } from "./existingArticles.js";
import { canonicalUrl } from "./textSimilarity.js";

describe("findExistingArticles", () => {
	const rows = [
		{ id: "a", guid: "g-a", url: "https://x.com/a", canonical_url: null },
		{
			id: "b",
			guid: "g-b",
			url: "https://x.com/b?utm_source=rss",
			canonical_url: canonicalUrl("https://x.com/b"),
		},
	];

	it("runs a single query for the whole batch and matches guid, url or canonical url", async () => {
		const run = vi.fn(async () => ({ rows }));
		const existing = await findExistingArticles(
			[
				{ guid: "g-a", url: "https://other/a" },
				{ guid: "new", url: "https://x.com/a" },
				{ guid: "new2", url: "https://x.com/b" },
				{ guid: "fresh", url: "https://x.com/fresh" },
			],
			run,
		);
		expect(run).toHaveBeenCalledTimes(1);
		const [sql, params] = run.mock.calls[0] as unknown as [string, unknown[][]];
		expect(sql).toContain("ANY($1::text[])");
		expect(params[0]).toEqual(["g-a", "new", "new2", "fresh"]);
		expect(existing({ guid: "g-a", url: "https://other/a" })).toBe("a");
		expect(existing({ guid: "new", url: "https://x.com/a" })).toBe("a");
		expect(existing({ guid: "new2", url: "https://x.com/b" })).toBe("b");
		expect(
			existing({ guid: "fresh", url: "https://x.com/fresh" }),
		).toBeUndefined();
	});

	it("skips the query when no candidate has guid and url", async () => {
		const run = vi.fn(async () => ({ rows }));
		const existing = await findExistingArticles(
			[{ guid: "", url: "https://x" }],
			run,
		);
		expect(run).not.toHaveBeenCalled();
		expect(existing({ guid: "g-a", url: "https://x.com/a" })).toBeUndefined();
	});
});
