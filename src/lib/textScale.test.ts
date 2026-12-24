import { describe, expect, it } from "vitest";
import {
	DEFAULT_TEXT_SCALE,
	MAX_TEXT_SCALE,
	MIN_TEXT_SCALE,
	parseTextScale,
	stepTextScale,
} from "./textScale";

describe("textScale", () => {
	it("falls back to 100% for missing, empty or non-numeric storage", () => {
		for (const raw of [null, undefined, "", "  ", "abc", Number.NaN, {}]) {
			expect(parseTextScale(raw)).toBe(DEFAULT_TEXT_SCALE);
		}
	});

	it("snaps valid numbers to the nearest scale step", () => {
		expect(parseTextScale("115")).toBe(115);
		expect(parseTextScale(143)).toBe(145);
		expect(parseTextScale(10)).toBe(MIN_TEXT_SCALE);
		expect(parseTextScale(999)).toBe(MAX_TEXT_SCALE);
	});

	it("steps up and down without leaving the range", () => {
		expect(stepTextScale(100, 1)).toBe(115);
		expect(stepTextScale(100, -1)).toBe(85);
		expect(stepTextScale(MIN_TEXT_SCALE, -1)).toBe(MIN_TEXT_SCALE);
		expect(stepTextScale(MAX_TEXT_SCALE, 1)).toBe(MAX_TEXT_SCALE);
	});
});
