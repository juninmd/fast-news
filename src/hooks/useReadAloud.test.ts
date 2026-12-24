import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReadAloud } from "./useReadAloud";

class FakeUtterance {
	text: string;
	lang = "";
	onend: (() => void) | null = null;
	onerror: (() => void) | null = null;

	constructor(text: string) {
		this.text = text;
	}
}

function stubSpeech() {
	const speak = vi.fn();
	const cancel = vi.fn();
	vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
	vi.stubGlobal("speechSynthesis", { speak, cancel });
	return { speak, cancel };
}

afterEach(() => vi.unstubAllGlobals());

describe("useReadAloud", () => {
	it("is unsupported when the browser has no speech synthesis", () => {
		vi.stubGlobal("speechSynthesis", undefined);
		const { result } = renderHook(() => useReadAloud());
		expect(result.current.supported).toBe(false);
		expect(() =>
			result.current.toggle({ title: "Título", content: "Corpo" }),
		).not.toThrow();
		expect(result.current.speaking).toBe(false);
	});

	it("speaks the title and body in Brazilian Portuguese and stops on a second toggle", () => {
		const { speak, cancel } = stubSpeech();
		const { result } = renderHook(() => useReadAloud());

		act(() =>
			result.current.toggle({ title: "Título", content: "Corpo da matéria" }),
		);
		expect(result.current.speaking).toBe(true);
		expect(speak).toHaveBeenCalledTimes(1);
		const utterance = speak.mock.calls[0]?.[0] as FakeUtterance;
		expect(utterance.text).toBe("Título. Corpo da matéria");
		expect(utterance.lang).toBe("pt-BR");

		act(() => result.current.toggle({ title: "Título" }));
		expect(result.current.speaking).toBe(false);
		expect(cancel).toHaveBeenCalled();
	});

	it("resets when speech ends or fails and ignores stale callbacks", () => {
		const { speak } = stubSpeech();
		const { result } = renderHook(() => useReadAloud());

		act(() => result.current.toggle({ title: "Primeiro" }));
		const first = speak.mock.calls[0]?.[0] as FakeUtterance;
		act(() => result.current.stop());
		act(() => result.current.toggle({ title: "Segundo" }));
		expect(result.current.speaking).toBe(true);

		// The cancelled first utterance must not clear the second one.
		act(() => first.onend?.());
		expect(result.current.speaking).toBe(true);

		const second = speak.mock.calls[1]?.[0] as FakeUtterance;
		act(() => second.onerror?.());
		expect(result.current.speaking).toBe(false);
	});

	it("cancels speech when the component unmounts", () => {
		const { cancel } = stubSpeech();
		const { result, unmount } = renderHook(() => useReadAloud());
		act(() => result.current.toggle({ title: "Título" }));
		unmount();
		expect(cancel).toHaveBeenCalled();
	});
});
