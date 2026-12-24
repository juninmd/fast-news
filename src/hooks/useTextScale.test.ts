import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { resetTextScale, useTextScale } from "./useTextScale";

describe("useTextScale", () => {
	beforeEach(() => {
		localStorage.clear();
		resetTextScale();
	});

	it("shares the chosen size between readers and persists it", () => {
		const first = renderHook(() => useTextScale());
		const second = renderHook(() => useTextScale());

		act(() => first.result.current.increase());

		expect(second.result.current.scale).toBe(115);
		expect(localStorage.getItem("fn_reader_text_scale")).toBe("115");

		// A reload reads the value back from storage.
		resetTextScale();
		expect(first.result.current.scale).toBe(115);
	});

	it("stops at the smallest and largest sizes", () => {
		const { result } = renderHook(() => useTextScale());

		act(() => {
			for (let i = 0; i < 6; i++) result.current.decrease();
		});
		expect(result.current.scale).toBe(85);
		expect(result.current.canDecrease).toBe(false);

		act(() => {
			for (let i = 0; i < 8; i++) result.current.increase();
		});
		expect(result.current.scale).toBe(145);
		expect(result.current.canIncrease).toBe(false);
	});
});
