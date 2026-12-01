import { describe, expect, it } from "vitest";
import {
	addUnique,
	applyReaderControls,
	containsWord,
	EMPTY_CONTROLS,
	parseControls,
} from "./readerControls";

const item = (
	o: Partial<{ source: string; category: string; title: string }>,
) => ({
	source: "G1",
	category: "Tech",
	title: "Título",
	...o,
});

describe("readerControls", () => {
	it("mutes a whole word, not substrings of other words", () => {
		expect(containsWord("A IA muda tudo", "ia")).toBe(true);
		expect(containsWord("Maria viajou à Bahia", "ia")).toBe(false);
	});

	it("ignores case and accents when muting", () => {
		expect(containsWord("Inteligência artificial", "INTELIGENCIA")).toBe(true);
	});

	it("hides muted sources, hidden categories and muted words", () => {
		const items = [
			item({ title: "um" }),
			item({ source: "UOL", title: "dois" }),
			item({ category: "Esportes", title: "três" }),
			item({ title: "copa do mundo" }),
		];
		const out = applyReaderControls(items, {
			...EMPTY_CONTROLS,
			mutedSources: ["uol"],
			hiddenCategories: ["esportes"],
			mutedWords: ["copa"],
		});
		expect(out.map((i) => i.title)).toEqual(["um"]);
	});

	it("keeps the same array when nothing is muted", () => {
		const items = [item({})];
		expect(applyReaderControls(items, EMPTY_CONTROLS)).toBe(items);
	});

	it("read-later alone never hides an article", () => {
		const items = [item({})];
		expect(
			applyReaderControls(items, { ...EMPTY_CONTROLS, readLater: ["x"] }),
		).toBe(items);
	});

	it("drops malformed stored data instead of crashing", () => {
		expect(
			parseControls({ mutedWords: "oops", mutedSources: [1, "ok"] }),
		).toEqual({
			...EMPTY_CONTROLS,
			mutedSources: ["ok"],
		});
		expect(parseControls(null)).toEqual(EMPTY_CONTROLS);
	});

	it("does not add an accent/case duplicate", () => {
		expect(addUnique(["Inteligência"], "inteligencia")).toEqual([
			"Inteligência",
		]);
		expect(addUnique([], "  ")).toEqual([]);
	});
});
