import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toNewsArticle, useNews } from "./useNews";

const article = (id: string) => ({
	id,
	title: `Título ${id}`,
	url: `https://example.com/${id}`,
	source: "G1",
	category: "Brasil",
	published_at: "2026-10-20T12:00:00Z",
});

function respond(data: unknown) {
	return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
}

afterEach(() => vi.unstubAllGlobals());

describe("useNews", () => {
	it("maps the source word count and ignores invalid values", () => {
		expect(
			toNewsArticle({
				...article("a"),
				word_count: 650,
			}).wordCount,
		).toBe(650);
		expect(
			toNewsArticle({
				...article("a"),
				word_count: null,
			}).wordCount,
		).toBeUndefined();
	});

	it("keeps an article without a date undated instead of just published", () => {
		const { published_at: _, ...undated } = article("a");
		expect(toNewsArticle(undated).publishedAt).toBeNull();
		expect(toNewsArticle(article("a")).publishedAt).toEqual(
			new Date("2026-10-20T12:00:00Z"),
		);
	});

	it("does not repeat articles that shifted onto the next page", async () => {
		const fetchMock = vi
			.fn()
			.mockImplementationOnce(() =>
				respond({
					articles: [article("a"), article("b")],
					hasMore: true,
					nextCursor: "c1",
				}),
			)
			.mockImplementationOnce(() =>
				respond({
					articles: [article("b"), article("c")],
					hasMore: false,
					nextCursor: null,
				}),
			);
		vi.stubGlobal("fetch", fetchMock);

		const { result } = renderHook(() => useNews());
		await waitFor(() => expect(result.current.articles).toHaveLength(2));
		await act(() => result.current.loadMore());

		expect(result.current.articles.map((a) => a.id)).toEqual(["a", "b", "c"]);
	});

	it("ignores a double loadMore while a page is already loading", async () => {
		let release: (v: unknown) => void = () => undefined;
		const slow = new Promise((r) => {
			release = r;
		});
		const fetchMock = vi
			.fn()
			.mockImplementationOnce(() =>
				respond({ articles: [article("a")], hasMore: true, nextCursor: "c1" }),
			)
			.mockImplementationOnce(() => slow);
		vi.stubGlobal("fetch", fetchMock);

		const { result } = renderHook(() => useNews());
		await waitFor(() => expect(result.current.articles).toHaveLength(1));
		await act(async () => {
			const first = result.current.loadMore();
			const second = result.current.loadMore();
			release({
				ok: true,
				json: () =>
					Promise.resolve({ articles: [], hasMore: false, nextCursor: null }),
			});
			await Promise.all([first, second]);
		});

		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("retries the same page after a failed loadMore instead of skipping it", async () => {
		const fetchMock = vi
			.fn()
			.mockImplementationOnce(() =>
				respond({ articles: [article("a")], hasMore: true, nextCursor: "c1" }),
			)
			.mockImplementationOnce(() => Promise.resolve({ ok: false }))
			.mockImplementation(() =>
				respond({ articles: [article("b")], hasMore: false, nextCursor: null }),
			);
		vi.stubGlobal("fetch", fetchMock);

		const { result } = renderHook(() => useNews());
		await waitFor(() => expect(result.current.articles).toHaveLength(1));
		await act(() => result.current.loadMore());
		expect(result.current.error).not.toBeNull();
		await act(() => result.current.loadMore());

		const cursors = fetchMock.mock.calls.map(([url]) =>
			new URL(url, "http://x").searchParams.get("cursor"),
		);
		expect(cursors).toEqual([null, "c1", "c1"]);
		expect(result.current.articles.map((a) => a.id)).toEqual(["a", "b"]);
	});
});
