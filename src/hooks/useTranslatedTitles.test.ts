import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type TranslateLang, useTranslatedTitles } from "./useTranslatedTitles";

const list = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `id${i}`, title: `Título ${i}` }));

const api = vi.fn();
const idsOf = (call: number) =>
	new URL(api.mock.calls[call]?.[0] as string, "http://x").searchParams
		.get("ids")
		?.split(",") ?? [];

beforeEach(() => {
	api.mockReset().mockImplementation(async (url: string) => {
		const params = new URL(url, "http://x").searchParams;
		return {
			ok: true,
			json: async () => ({
				data: (params.get("ids") ?? "").split(",").map((id) => ({
					id,
					title: `${params.get("lang")} ${id}`,
					origin: "cache",
				})),
			}),
		};
	});
	vi.stubGlobal("fetch", api);
});
afterEach(() => vi.unstubAllGlobals());

const run = (n: number, lang: TranslateLang = "en") =>
	renderHook(
		(p: { articles: ReturnType<typeof list>; lang: TranslateLang }) =>
			useTranslatedTitles(p.articles, p.lang),
		{ initialProps: { articles: list(n), lang } },
	);

it("translates past the first 100 articles, within the limit of each request", async () => {
	const { result } = run(150);
	await waitFor(() => expect(result.current[149]?.title).toBe("en id149"));
	expect(result.current[0]?.title).toBe("en id0");
	expect(api).toHaveBeenCalledTimes(2);
	expect(idsOf(0)).toHaveLength(100);
	expect(idsOf(1)).toHaveLength(50);
});

it("a new page asks only for the new articles and keeps the old titles", async () => {
	const { result, rerender } = run(50);
	await waitFor(() => expect(result.current[49]?.title).toBe("en id49"));
	rerender({ articles: list(70), lang: "en" });
	expect(result.current[0]?.title).toBe("en id0");
	await waitFor(() => expect(result.current[69]?.title).toBe("en id69"));
	expect(idsOf(1)).toEqual(
		list(70)
			.slice(50)
			.map((a) => a.id),
	);
});

it("changing the language drops the previous titles at once", async () => {
	const { result, rerender } = run(5);
	await waitFor(() => expect(result.current[0]?.title).toBe("en id0"));
	const articles = list(5);
	rerender({ articles, lang: "es" });
	expect(result.current[0]?.title).toBe("Título 0");
	await waitFor(() => expect(result.current[0]?.title).toBe("es id0"));
	rerender({ articles, lang: "off" });
	expect(result.current).toBe(articles);
});

it("a failed request is repeated with the next page", async () => {
	api.mockResolvedValueOnce({ ok: false, status: 502 });
	const { result, rerender } = run(3);
	await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
	await new Promise((r) => setTimeout(r, 0));
	rerender({ articles: list(4), lang: "en" });
	await waitFor(() => expect(result.current[3]?.title).toBe("en id3"));
	expect(idsOf(1)).toHaveLength(4);
});
