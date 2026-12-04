import { describe, expect, it } from "vitest";
import { filterSources, SOURCES } from "./sources.js";

describe("filterSources (get_sources)", () => {
	it("sem filtros devolve todas as fontes", () => {
		expect(filterSources(SOURCES, {})).toHaveLength(SOURCES.length);
	});

	it("filtra por categoria, sem diferenciar maiúsculas", () => {
		const out = filterSources(SOURCES, { category: "gaming" });
		expect(out.map((s) => s.name)).toEqual(["Steam News"]);
	});

	it("filtra por empresa e devolve vazio quando nada casa", () => {
		expect(filterSources(SOURCES, { company: "OpenAI" })).toHaveLength(1);
		expect(filterSources(SOURCES, { company: "Nope" })).toEqual([]);
	});
});
