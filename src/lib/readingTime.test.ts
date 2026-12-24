import { describe, expect, it } from "vitest";
import {
	countWords,
	readingMinutes,
	remainingLabel,
	remainingMinutes,
} from "./readingTime";

describe("readingTime", () => {
	it("counts words ignoring extra whitespace and empty input", () => {
		expect(countWords("")).toBe(0);
		expect(countWords("   ")).toBe(0);
		expect(countWords(undefined)).toBe(0);
		expect(countWords("  uma  notícia\ncom   palavras ")).toBe(4);
	});

	it("rounds up and never reports less than one minute", () => {
		expect(readingMinutes({ text: "" })).toBe(1);
		expect(readingMinutes({ wordCount: 200 })).toBe(1);
		expect(readingMinutes({ wordCount: 201 })).toBe(2);
		expect(readingMinutes({ wordCount: 720 })).toBe(4);
	});

	it("prefers the source word count over the truncated excerpt", () => {
		expect(
			readingMinutes({ wordCount: 600, text: "trecho curto de resumo" }),
		).toBe(3);
		expect(readingMinutes({ wordCount: 0, text: "a b c d" })).toBe(1);
	});

	it("shrinks the remaining time with progress and concludes at 100%", () => {
		expect(remainingMinutes(4, 0)).toBe(4);
		expect(remainingMinutes(4, 50)).toBe(2);
		expect(remainingMinutes(4, 99)).toBe(1);
		expect(remainingMinutes(4, 100)).toBe(0);
		expect(remainingMinutes(4, 130)).toBe(0);
		expect(remainingMinutes(4, -10)).toBe(4);
	});

	it("formats singular, plural and finished labels", () => {
		expect(remainingLabel(4, 0)).toBe("~4 min restantes");
		expect(remainingLabel(3, 70)).toBe("~1 min restante");
		expect(remainingLabel(4, 100)).toBe("leitura concluída");
	});
});
