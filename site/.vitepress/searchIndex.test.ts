import { describe, expect, it } from "vitest";
import { searchableMarkdown } from "./searchIndex";

const edition = [
	"---",
	'title: "O Fio — Edição da Manhã"',
	"---",
	"# Manchete do dia",
	"Texto longo da manchete.",
	"## Destaques",
	"### Destaque um",
	"corpo",
	"## O fio do dia",
	"### Fio um",
	"## Política",
	"### Notícia comum que não entra no índice",
	"corpo",
].join("\n");

describe("searchableMarkdown", () => {
	it("keeps only the headline and curated stories of an edition", () => {
		expect(searchableMarkdown(edition, "edicoes/2026-11-12-manha.md")).toBe(
			"# Manchete do dia\n\n### Destaque um\n\n### Fio um",
		);
	});

	it("indexes other pages in full", () => {
		expect(searchableMarkdown(edition, "arquivo.md")).toBe(edition);
		expect(searchableMarkdown(edition, "edicoes/README.md")).toBe(edition);
	});
});
