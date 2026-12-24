import { describe, expect, it, vi } from "vitest";
import { headline } from "./fixtures.js";

vi.mock("../database/client.js", () => ({ query: vi.fn() }));

const { buildStoryThreads, mergeThreads } = await import("./storyThreads.js");

const at = (min: number) => new Date(Date.UTC(2026, 9, 27, 18, min));
const hs = [1, 2, 3, 4, 5, 6].map((n) =>
	headline({ sourceId: `art-${n}`, createdAt: at(n) }),
);
const byArticle = new Map(hs.map((h) => [h.sourceId as string, h]));
const row = (
	n: number,
	over: Partial<Parameters<typeof buildStoryThreads>[0][number]> = {},
) => ({
	story_id: "s1",
	story_title: "Flávio Bolsonaro deixa o país",
	article_count: 2,
	article_id: `art-${n}`,
	event_type: "new_development",
	headline: `manchete ${n}`,
	what_changed: null,
	occurred_at: at(n),
	...over,
});

describe("buildStoryThreads", () => {
	it("builds an ordered thread, preferring what_changed over the headline", () => {
		const [t] = buildStoryThreads(
			[
				row(3, {
					event_type: "resolution",
					what_changed: "PF cancela o passaporte",
				}),
				row(1),
				row(2, { event_type: "escalation" }),
			],
			byArticle,
		);
		expect(t?.storyId).toBe("s1");
		expect(t?.eventos.map((e) => [e.texto, e.tipo])).toEqual([
			["manchete 1", "development"],
			["manchete 2", "escalation"],
			["PF cancela o passaporte", "resolution"],
		]);
	});

	it("skips unknown articles, repeated headlines and one-event stories", () => {
		const out = buildStoryThreads(
			[
				row(1),
				row(1, { event_type: "escalation" }),
				row(9),
				row(2, { story_id: "s2" }),
			],
			byArticle,
		);
		expect(out).toEqual([]);
	});

	it("collapses outlets repeating the same fact into one event", () => {
		const copies = ["a", "b", "c"].map((o, i) =>
			headline({
				sourceId: `c${i}`,
				title: "Governo Trump dará vistos dos EUA a Flávio Bolsonaro e família",
				source: o,
				createdAt: at(10 + i),
			}),
		);
		const map = new Map(copies.map((h) => [h.sourceId as string, h]));
		const mk = (i: number) => ({ ...row(1), article_id: `c${i}` });
		expect(buildStoryThreads([mk(0), mk(1), mk(2)], map)).toEqual([]);
	});

	it("ranks widely covered stories first, turning points breaking ties", () => {
		const out = buildStoryThreads(
			[
				row(1),
				row(2),
				row(3, { story_id: "s2", event_type: "escalation" }),
				row(4, { story_id: "s2", event_type: "resolution" }),
				row(5, { story_id: "s3", article_count: 9 }),
				row(6, { story_id: "s3", article_count: 9 }),
			],
			byArticle,
		);
		expect(out.map((t) => t.storyId)).toEqual(["s3", "s2", "s1"]);
	});
});

describe("buildStoryThreads with what the model really wrote", () => {
	it("titles the thread with its first headline when the stored title is about the analysis", () => {
		const [t] = buildStoryThreads(
			[1, 2].map((n) =>
				row(n, {
					story_title: "Análise do Novo Artigo no Contexto da História",
				}),
			),
			byArticle,
		);
		expect(t?.tema).toBe(byArticle.get("art-1")?.title);
	});

	it("does not make a thread of forecasts for different cities", () => {
		const pages = ["Buritizal", "Cajuru", "Barretos"].map((city, i) =>
			headline({
				sourceId: `w${i}`,
				title: `Previsão do tempo hoje para ${city} (SP): ${["sol", "chuva forte", "nublado"][i]}`,
				createdAt: at(20 + i),
			}),
		);
		const map = new Map(pages.map((h) => [h.sourceId as string, h]));
		expect(
			buildStoryThreads(
				pages.map((h) => ({ ...row(1), article_id: h.sourceId as string })),
				map,
			),
		).toEqual([]);
	});

	it("does not make a thread of items collected in the same minute", () => {
		const chapters = [
			"Redução de dimensionalidade",
			"Detecção de anomalias",
		].map((title, i) =>
			headline({ sourceId: `k${i}`, title, createdAt: at(30) }),
		);
		const map = new Map(chapters.map((h) => [h.sourceId as string, h]));
		expect(
			buildStoryThreads(
				chapters.map((h) => ({ ...row(1), article_id: h.sourceId as string })),
				map,
			),
		).toEqual([]);
	});
});

describe("mergeThreads", () => {
	it("keeps stored threads and drops written ones that repeat their sources", () => {
		const stored = [
			{ tema: "A", eventos: [1, 2].map((fonte) => ({ fonte, texto: "x" })) },
		];
		const written = [
			{
				tema: "A2",
				eventos: [1, 2, 3].map((fonte) => ({ fonte, texto: "y" })),
			},
			{ tema: "B", eventos: [7, 8].map((fonte) => ({ fonte, texto: "z" })) },
		];
		expect(mergeThreads(stored, written).map((t) => t.tema)).toEqual([
			"A",
			"B",
		]);
	});
});
