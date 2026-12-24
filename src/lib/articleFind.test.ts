import { describe, expect, it } from "vitest";
import { findMatches, splitMatches } from "./articleFind";

describe("findMatches", () => {
	it("matches regardless of case and accents, pointing at the original text", () => {
		const text = "Energía solar e ENERGIA eólica";
		const matches = findMatches(text, "energia");
		expect(matches.map((m) => text.slice(m.start, m.end))).toEqual([
			"Energía",
			"ENERGIA",
		]);
	});

	it("finds non-overlapping occurrences", () => {
		const matches = findMatches("aaaa", "aa");
		expect(matches).toEqual([
			{ start: 0, end: 2 },
			{ start: 2, end: 4 },
		]);
	});

	it("treats regex characters as literal text", () => {
		const text = "custo (alto) e [baixo]";
		const matches = findMatches(text, "(alto)");
		expect(matches.map((m) => text.slice(m.start, m.end))).toEqual(["(alto)"]);
		expect(findMatches(text, ".*")).toEqual([]);
	});

	it("trims the query and ignores empty or missing input", () => {
		expect(findMatches("notícia", "  notícia  ")).toHaveLength(1);
		expect(findMatches("notícia", "   ")).toEqual([]);
		expect(findMatches("", "notícia")).toEqual([]);
	});

	it("matches a multi-word query across the article text", () => {
		const text = "A energia solar cresce no Brasil.";
		const matches = findMatches(text, "energia solar");
		expect(text.slice(matches[0]?.start, matches[0]?.end)).toBe(
			"energia solar",
		);
	});
});

describe("splitMatches", () => {
	it("rebuilds the original text and tags each match with its index", () => {
		const text = "Energia solar e Energia eólica";
		const matches = findMatches(text, "energia");
		const parts = splitMatches(text, matches);
		expect(parts.map((p) => p.text).join("")).toBe(text);
		expect(parts.filter((p) => p.match !== null)).toEqual([
			{ text: "Energia", match: 0 },
			{ text: "Energia", match: 1 },
		]);
	});

	it("returns the plain text when the match list is empty", () => {
		expect(splitMatches("texto", [])).toEqual([{ text: "texto", match: null }]);
	});
});
