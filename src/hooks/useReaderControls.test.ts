import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { resetReaderControls, useReaderControls } from "./useReaderControls";

describe("useReaderControls", () => {
	beforeEach(() => {
		localStorage.clear();
		resetReaderControls();
	});

	it("shares mutes between instances and persists them", () => {
		const card = renderHook(() => useReaderControls());
		const drawer = renderHook(() => useReaderControls());

		act(() => card.result.current.muteSource("UOL"));

		expect(drawer.result.current.controls.mutedSources).toEqual(["UOL"]);
		expect(
			JSON.parse(localStorage.getItem("fn_reader_controls") ?? "{}"),
		).toMatchObject({
			mutedSources: ["UOL"],
		});
	});

	it("toggles read later and undoes a muted word", () => {
		const { result } = renderHook(() => useReaderControls());

		act(() => result.current.toggleReadLater("a1"));
		expect(result.current.isReadLater("a1")).toBe(true);
		act(() => result.current.toggleReadLater("a1"));
		expect(result.current.isReadLater("a1")).toBe(false);

		act(() => result.current.muteWord("Copa"));
		act(() => result.current.unmuteWord("copa"));
		expect(result.current.controls.mutedWords).toEqual([]);
	});
});
