import { useCallback, useSyncExternalStore } from "react";
import {
	addUnique,
	EMPTY_CONTROLS,
	fold,
	parseControls,
	type ReaderControls,
	removeFolded,
} from "../lib/readerControls";

const KEY = "fn_reader_controls";

function load(): ReaderControls {
	try {
		return parseControls(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
	} catch {
		return EMPTY_CONTROLS;
	}
}

let state: ReaderControls = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function update(patch: Partial<ReaderControls>) {
	state = { ...state, ...patch };
	try {
		localStorage.setItem(KEY, JSON.stringify(state));
	} catch {
		// storage blocked or full: the controls last until the tab closes
	}
	for (const listener of listeners) listener();
}

/** Re-reads storage; tests use it to start from a clean slate. */
export function resetReaderControls() {
	state = load();
	for (const listener of listeners) listener();
}

/**
 * Module-level store (like useBookmarks) so a card, the filter drawer and the
 * feed all see the same mutes without prop drilling.
 */
export function useReaderControls() {
	const controls = useSyncExternalStore(subscribe, () => state);

	const muteSource = useCallback(
		(s: string) => update({ mutedSources: addUnique(state.mutedSources, s) }),
		[],
	);
	const unmuteSource = useCallback(
		(s: string) =>
			update({ mutedSources: removeFolded(state.mutedSources, s) }),
		[],
	);
	const muteWord = useCallback(
		(w: string) => update({ mutedWords: addUnique(state.mutedWords, w) }),
		[],
	);
	const unmuteWord = useCallback(
		(w: string) => update({ mutedWords: removeFolded(state.mutedWords, w) }),
		[],
	);
	const hideCategory = useCallback(
		(c: string) =>
			update({ hiddenCategories: addUnique(state.hiddenCategories, c) }),
		[],
	);
	const showCategory = useCallback(
		(c: string) =>
			update({ hiddenCategories: removeFolded(state.hiddenCategories, c) }),
		[],
	);
	const toggleReadLater = useCallback((id: string) => {
		update({
			readLater: state.readLater.includes(id)
				? state.readLater.filter((x) => x !== id)
				: [id, ...state.readLater],
		});
	}, []);
	const clearMutes = useCallback(
		() => update({ mutedSources: [], mutedWords: [], hiddenCategories: [] }),
		[],
	);

	return {
		controls,
		muteSource,
		unmuteSource,
		muteWord,
		unmuteWord,
		hideCategory,
		showCategory,
		toggleReadLater,
		clearMutes,
		isReadLater: (id: string) => controls.readLater.includes(id),
		isSourceMuted: (s: string) =>
			controls.mutedSources.some((x) => fold(x) === fold(s)),
	};
}
