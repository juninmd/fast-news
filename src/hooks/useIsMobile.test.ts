import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsMobile } from "./useIsMobile";

function stubMatchMedia(initial: boolean) {
	let listener: (() => void) | undefined;
	const mql = {
		matches: initial,
		addEventListener: vi.fn((_: string, l: () => void) => {
			listener = l;
		}),
		removeEventListener: vi.fn(),
	};
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => mql),
	);
	window.matchMedia = globalThis.matchMedia;
	return {
		mql,
		change(next: boolean) {
			mql.matches = next;
			listener?.();
		},
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
	delete (window as any).matchMedia;
});

describe("useIsMobile", () => {
	it("follows the media query as the viewport changes", () => {
		const media = stubMatchMedia(false);
		const { result, unmount } = renderHook(() => useIsMobile());
		expect(result.current).toBe(false);
		act(() => media.change(true));
		expect(result.current).toBe(true);
		unmount();
		expect(media.mql.removeEventListener).toHaveBeenCalled();
	});

	it("is always mobile inside the native app", () => {
		stubMatchMedia(false);
		vi.stubGlobal("Capacitor", { isNativePlatform: () => true });
		const { result } = renderHook(() => useIsMobile());
		expect(result.current).toBe(true);
	});

	it("falls back to desktop when matchMedia is unavailable", () => {
		const { result } = renderHook(() => useIsMobile());
		expect(result.current).toBe(false);
	});
});
