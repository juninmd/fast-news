import { useCallback, useEffect, useRef, useState } from "react";
import { type ReadableArticle, readAloudText } from "../lib/readAloud";

function speechSupported(): boolean {
	const synth =
		typeof window !== "undefined" ? window.speechSynthesis : undefined;
	return (
		typeof synth?.speak === "function" &&
		typeof SpeechSynthesisUtterance !== "undefined"
	);
}

/** Browser speech synthesis for the reader; the article never leaves the device. */
export function useReadAloud() {
	const supported = speechSupported();
	const [speaking, setSpeaking] = useState(false);
	const current = useRef<SpeechSynthesisUtterance | null>(null);

	const stop = useCallback(() => {
		if (!supported) return;
		current.current = null;
		window.speechSynthesis?.cancel();
		setSpeaking(false);
	}, [supported]);

	const speak = useCallback(
		(article: ReadableArticle) => {
			if (!supported) return;
			const synth = window.speechSynthesis;
			if (!synth) return;
			const text = readAloudText(article);
			if (!text) return;
			const utterance = new SpeechSynthesisUtterance(text);
			utterance.lang = "pt-BR";
			const clear = () => {
				if (current.current !== utterance) return;
				current.current = null;
				setSpeaking(false);
			};
			utterance.onend = clear;
			utterance.onerror = clear;
			synth.cancel();
			current.current = utterance;
			setSpeaking(true);
			synth.speak(utterance);
		},
		[supported],
	);

	const toggle = useCallback(
		(article: ReadableArticle) => {
			if (current.current) stop();
			else speak(article);
		},
		[speak, stop],
	);

	useEffect(
		() => () => {
			if (!supported) return;
			current.current = null;
			window.speechSynthesis?.cancel();
		},
		[supported],
	);

	return { supported, speaking, toggle, stop };
}
