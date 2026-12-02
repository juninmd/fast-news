import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { HISTORY_LIMIT, useReadingHistory } from "./useReadingHistory";

describe("useReadingHistory", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it("shows an article as read on every card once any instance marks it", () => {
		// AppNeo/ArticleModal mark reads; NewsCard asks wasRead() from its own
		// hook call. Per-instance state left cards stale until remount.
		const modal = renderHook(() => useReadingHistory());
		const card = renderHook(() => useReadingHistory());

		act(() => modal.result.current.markRead("a1", "Título 1"));

		expect(card.result.current.wasRead("a1")).toBe(true);
	});

	it("does not erase entries written by another instance", () => {
		const app = renderHook(() => useReadingHistory());
		const modal = renderHook(() => useReadingHistory());

		act(() => app.result.current.markRead("a1", "Título 1"));
		act(() => modal.result.current.markRead("a2", "Título 2"));

		const saved = JSON.parse(localStorage.getItem("fn_history") ?? "[]");
		expect(saved.map((h: { id: string }) => h.id)).toEqual(["a2", "a1"]);
		expect(app.result.current.history).toHaveLength(2);
	});

	it("keeps at most HISTORY_LIMIT entries", () => {
		const { result } = renderHook(() => useReadingHistory());

		act(() => {
			for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
				result.current.markRead(`h${i}`, `Título ${i}`);
			}
		});

		expect(result.current.history).toHaveLength(HISTORY_LIMIT);
		expect(result.current.history[0].id).toBe(`h${HISTORY_LIMIT + 4}`);
		expect(result.current.history[HISTORY_LIMIT - 1].id).toBe("h5");
		expect(result.current.wasRead("h0")).toBe(false);
		expect(result.current.wasRead(`h${HISTORY_LIMIT + 4}`)).toBe(true);
		expect(JSON.parse(localStorage.getItem("fn_history") ?? "[]")).toHaveLength(
			HISTORY_LIMIT,
		);
	});
});
