import { describe, expect, it } from "vitest";
import { readAloudText } from "./readAloud";

describe("readAloudText", () => {
	it("reads the title followed by the full content", () => {
		expect(
			readAloudText({
				title: "Economia cresce",
				summary: "Resumo curto",
				content: "Texto completo da matéria.",
			}),
		).toBe("Economia cresce. Texto completo da matéria.");
	});

	it("falls back to the summary when there is no content", () => {
		expect(
			readAloudText({
				title: "Economia cresce",
				summary: "  Resumo curto.  ",
				content: "   ",
			}),
		).toBe("Economia cresce. Resumo curto.");
	});

	it("avoids doubling punctuation and empty pieces", () => {
		expect(readAloudText({ title: "E agora?", content: "Siga o fio." })).toBe(
			"E agora? Siga o fio.",
		);
		expect(readAloudText({ title: "Só título" })).toBe("Só título");
		expect(readAloudText({ title: "", summary: "Só resumo" })).toBe(
			"Só resumo",
		);
		expect(readAloudText({ title: "  ", content: null })).toBe("");
	});
});
