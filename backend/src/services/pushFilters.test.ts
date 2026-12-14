import { describe, expect, it } from "vitest";
import { matchesTarget, parseFilters } from "./pushFilters.js";

const target = {
	sections: ["Política", "Cripto"],
	text: "Bitcoin passa de US$ 100 mil\nDólar fecha em queda",
};

describe("parseFilters", () => {
	it("treats missing or empty selections as 'every edition'", () => {
		expect(parseFilters(undefined)).toBeNull();
		expect(parseFilters({ sections: [], keywords: [] })).toBeNull();
		expect(parseFilters({ sections: ["  "] })).toBeNull();
	});
	it("rejects wrong shapes so the route can answer 400", () => {
		expect(parseFilters("Cripto")).toBeUndefined();
		expect(parseFilters({ sections: "Cripto" })).toBeUndefined();
		expect(parseFilters({ keywords: [1] })).toBeUndefined();
	});
	it("trims, dedupes and bounds the lists", () => {
		const f = parseFilters({
			sections: [" Cripto ", "cripto", "x".repeat(41)],
			keywords: Array.from({ length: 20 }, (_, i) => `k${i}`),
		});
		expect(f?.sections).toEqual(["Cripto"]);
		expect(f?.keywords).toHaveLength(8);
	});
});

describe("matchesTarget", () => {
	it("sends everything when the subscriber chose nothing", () => {
		expect(matchesTarget(null, target)).toBe(true);
		expect(matchesTarget(undefined, target)).toBe(true);
	});
	it("matches a section ignoring case and accents", () => {
		expect(
			matchesTarget({ sections: ["politica"], keywords: [] }, target),
		).toBe(true);
		expect(
			matchesTarget({ sections: ["Esportes"], keywords: [] }, target),
		).toBe(false);
	});
	it("matches a keyword in the edition headlines, ignoring accents", () => {
		expect(matchesTarget({ sections: [], keywords: ["dolar"] }, target)).toBe(
			true,
		);
		expect(
			matchesTarget({ sections: [], keywords: ["petróleo"] }, target),
		).toBe(false);
	});
	it("does not drop a subscriber whose stored filters are corrupt", () => {
		expect(matchesTarget({ sections: 5 } as never, target)).toBe(true);
	});
});
