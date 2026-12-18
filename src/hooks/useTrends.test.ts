import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTrends } from "./useTrends";

afterEach(() => vi.unstubAllGlobals());

describe("useTrends", () => {
	it("shares one in-flight request between components asking for the same hours", async () => {
		let release: (value: unknown) => void = () => undefined;
		const pending = new Promise((resolve) => {
			release = resolve;
		});
		const fetchMock = vi.fn().mockReturnValue(pending);
		vi.stubGlobal("fetch", fetchMock);

		const first = renderHook(() => useTrends(24));
		const second = renderHook(() => useTrends(24));
		expect(fetchMock).toHaveBeenCalledTimes(1);

		const report = { windowHours: 24, totalArticles: 1, terms: [], themes: [] };
		await act(async () => {
			release({ ok: true, json: async () => report });
			await pending;
		});

		await waitFor(() => {
			expect(first.result.current.report).toEqual(report);
			expect(second.result.current.report).toEqual(report);
		});
	});

	it("does not fetch while disabled, then fetches once enabled", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			json: async () => ({
				windowHours: 24,
				totalArticles: 0,
				terms: [],
				themes: [],
			}),
		});
		vi.stubGlobal("fetch", fetchMock);

		const { result, rerender } = renderHook(
			({ enabled }) => useTrends(24, enabled),
			{ initialProps: { enabled: false } },
		);
		expect(fetchMock).not.toHaveBeenCalled();

		rerender({ enabled: true });
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
