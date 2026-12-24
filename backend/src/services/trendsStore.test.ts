import { expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
vi.mock("../database/client.js", () => ({ query }));
vi.mock("./cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(),
}));

import { getTrends } from "./trendsStore.js";

const row = (id: string, title: string, source: string, outlet: string) => ({
	id,
	title,
	source,
	outlet,
	theme: "Economia",
	published_at: new Date(Date.now() - 3_600_000).toISOString(),
});

it("counts the section feeds of one paper once and shows the feed's name", async () => {
	const folha = "folha.uol.com.br";
	query.mockResolvedValue({
		rows: [
			row("1", "Selic sobe outra vez", "Folha - Mercado", folha),
			row("2", "Selic pressiona crédito", "Folha - Poder", folha),
			row("3", "Selic preocupa indústria", "Folha - Opinião", folha),
			row("4", "Furacão avança no Caribe", "Folha - Mundo", folha),
			row("5", "Furacão deixa Cuba sem luz", "g1", "g1.globo.com"),
			row("6", "Furacão perde força", "BBC", "bbc.com"),
		],
	});
	const { terms } = await getTrends(24);
	expect(terms.map((t) => t.term)).not.toContain("selic");
	const storm = terms.find((t) => t.term === "furacão");
	expect(storm?.sources).toBe(3);
	expect(storm?.headlines.map((h) => h.source).sort()).toEqual([
		"BBC",
		"Folha - Mundo",
		"g1",
	]);
});
