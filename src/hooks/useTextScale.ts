import { useCallback, useSyncExternalStore } from "react";
import {
	DEFAULT_TEXT_SCALE,
	MAX_TEXT_SCALE,
	MIN_TEXT_SCALE,
	parseTextScale,
	stepTextScale,
	type TextScale,
} from "../lib/textScale";

const KEY = "fn_reader_text_scale";

function load(): TextScale {
	try {
		return parseTextScale(localStorage.getItem(KEY));
	} catch {
		return DEFAULT_TEXT_SCALE;
	}
}

let state: TextScale = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function update(next: TextScale) {
	if (next === state) return;
	state = next;
	try {
		localStorage.setItem(KEY, String(state));
	} catch {
		// storage blocked: the size lasts until the tab closes
	}
	for (const listener of listeners) listener();
}

/** Re-reads storage; tests use it to start from a clean slate. */
export function resetTextScale() {
	state = load();
	for (const listener of listeners) listener();
}

/** Remembers the reader's preferred article text size across sessions. */
export function useTextScale() {
	const scale = useSyncExternalStore(subscribe, () => state);
	const increase = useCallback(() => update(stepTextScale(state, 1)), []);
	const decrease = useCallback(() => update(stepTextScale(state, -1)), []);
	return {
		scale,
		increase,
		decrease,
		canDecrease: scale > MIN_TEXT_SCALE,
		canIncrease: scale < MAX_TEXT_SCALE,
	};
}
