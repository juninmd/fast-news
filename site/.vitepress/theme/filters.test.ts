import { describe, expect, it } from "vitest";
import { loadFilters, parseKeywords, saveFilters } from "./filters";

const memory = () => {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
	};
};

describe("parseKeywords", () => {
	it("splits on commas and newlines, dedupes and caps at 8", () => {
		expect(parseKeywords("bitcoin, dólar,\nbitcoin")).toEqual([
			"bitcoin",
			"dólar",
		]);
		expect(
			parseKeywords(Array.from({ length: 12 }, (_, i) => `k${i}`).join(",")),
		).toHaveLength(8);
	});
	it("drops blanks and keywords the server would refuse", () => {
		expect(parseKeywords(" , ,x".concat(",", "y".repeat(41)))).toEqual(["x"]);
	});
});

describe("filters storage", () => {
	it("round-trips what was saved", () => {
		const s = memory();
		saveFilters({ sections: ["Cripto"], keywords: ["bitcoin"] }, s);
		expect(loadFilters(s)).toEqual({
			sections: ["Cripto"],
			keywords: ["bitcoin"],
		});
	});
	it("falls back to no filter on corrupt or blocked storage", () => {
		expect(loadFilters({ getItem: () => "{oops" })).toEqual({
			sections: [],
			keywords: [],
		});
		expect(
			loadFilters({
				getItem: () => {
					throw new Error("blocked");
				},
			}),
		).toEqual({ sections: [], keywords: [] });
		expect(() =>
			saveFilters(
				{ sections: [], keywords: [] },
				{
					setItem: () => {
						throw new Error("full");
					},
				},
			),
		).not.toThrow();
	});
});
