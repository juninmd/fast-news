import { describe, expect, it } from "vitest";
import { normalizeHits, searchUrl } from "./searchApi";

describe("searchUrl", () => {
	it("encodes the query so it cannot add parameters", () => {
		expect(searchUrl(" a&b=c ", "https://api.test")).toBe(
			"https://api.test/api/news/search?q=a%26b%3Dc",
		);
	});
});

describe("normalizeHits", () => {
	it("keeps well-formed hits and drops unsafe or broken ones", () => {
		const hits = normalizeHits({
			data: [
				{
					title: "Bom",
					url: "https://a.test/x",
					source: "A",
					summary: "s",
					published_at: "2026-12-13T10:00:00Z",
				},
				{ title: "Script", url: "javascript:alert(1)" },
				{ title: "", url: "https://a.test/y" },
				null,
				{ title: 5, url: "https://a.test/z" },
			],
		});
		expect(hits.map((h) => h.title)).toEqual(["Bom"]);
	});
	it("returns nothing for an unexpected payload", () => {
		expect(normalizeHits(null)).toEqual([]);
		expect(normalizeHits({ data: "x" })).toEqual([]);
	});
});
