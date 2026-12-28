import { describe, expect, it } from "vitest";
import {
	DEFAULT_SEARCH_FILTERS,
	facet,
	filterResults,
	splitHighlight,
} from "./searchFilters";

const NOW = Date.parse("2026-12-01T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
const items = [
	{ id: 1, source: "G1", category: "Tech", publishedAt: hoursAgo(2) },
	{ id: 2, source: "UOL", category: "Tech", publishedAt: hoursAgo(72) },
	{ id: 3, source: "G1", category: "Mundo", publishedAt: hoursAgo(24 * 20) },
	{ id: 4, source: "G1", category: "Mundo", publishedAt: "not a date" },
];

describe("filterResults", () => {
	it("returns the input untouched without filters", () => {
		expect(filterResults(items, DEFAULT_SEARCH_FILTERS, NOW)).toBe(items);
	});

	it("combines source, category and date range", () => {
		const f = { source: "G1", category: "Tech", range: "24h" as const };
		expect(filterResults(items, f, NOW).map((i) => i.id)).toEqual([1]);
	});

	it("drops undated items when a date range is set", () => {
		const undated = { ...items[0], id: 5, publishedAt: null };
		const out = filterResults(
			[...items, undated],
			{ ...DEFAULT_SEARCH_FILTERS, range: "30d" },
			NOW,
		);
		expect(out.map((i) => i.id)).toEqual([1, 2, 3]);
	});

	it("counts facets, most frequent first", () => {
		expect(facet(items, (i) => i.source)).toEqual([
			{ value: "G1", count: 3 },
			{ value: "UOL", count: 1 },
		]);
	});
});

describe("splitHighlight", () => {
	it("marks query words regardless of case and accents, keeping original text", () => {
		const segs = splitHighlight("Energía solar e ENERGIA eólica", "energia");
		expect(segs.filter((s) => s.match).map((s) => s.text)).toEqual([
			"Energía",
			"ENERGIA",
		]);
		expect(segs.map((s) => s.text).join("")).toBe(
			"Energía solar e ENERGIA eólica",
		);
	});

	it("merges overlapping matches and ignores words under 3 chars", () => {
		const segs = splitHighlight(
			"inteligência artificial",
			"inteli inteligencia de",
		);
		expect(segs.filter((s) => s.match).map((s) => s.text)).toEqual([
			"inteligência",
		]);
	});

	it("does not treat regex characters in the query as a pattern", () => {
		expect(splitHighlight("a (b) c", "(b).*")).toEqual([
			{ text: "a (b) c", match: false },
		]);
	});

	it("returns plain text without a usable query", () => {
		expect(splitHighlight("abc", "")).toEqual([{ text: "abc", match: false }]);
	});
});
