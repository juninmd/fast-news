export interface ReaderControls {
	mutedSources: string[];
	mutedWords: string[];
	hiddenCategories: string[];
	readLater: string[];
}

export const EMPTY_CONTROLS: ReaderControls = {
	mutedSources: [],
	mutedWords: [],
	hiddenCategories: [],
	readLater: [],
};

interface Hideable {
	source: string;
	category: string;
	title: string;
	excerpt?: string;
}

const MARKS = /[̀-ͯ]/g;

/** Case- and accent-insensitive form, so "Inteligência" and "inteligencia" collide. */
export function fold(text: string): string {
	return text.normalize("NFD").replace(MARKS, "").toLowerCase().trim();
}

/** Whole-word match: muting "ia" must not hide "Maria" or "Bahia". */
export function containsWord(text: string, word: string): boolean {
	const w = fold(word);
	if (!w) return false;
	const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(
		`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
		"u",
	).test(fold(text));
}

export function isHidden(item: Hideable, c: ReaderControls): boolean {
	if (c.mutedSources.some((s) => fold(s) === fold(item.source))) return true;
	if (c.hiddenCategories.some((s) => fold(s) === fold(item.category)))
		return true;
	if (c.mutedWords.length === 0) return false;
	const text = `${item.title} ${item.excerpt ?? ""}`;
	return c.mutedWords.some((w) => containsWord(text, w));
}

/** Returns the same array when nothing is muted, so memoised consumers do not re-render. */
export function applyReaderControls<T extends Hideable>(
	items: T[],
	c: ReaderControls,
): T[] {
	if (
		!c.mutedSources.length &&
		!c.mutedWords.length &&
		!c.hiddenCategories.length
	)
		return items;
	return items.filter((item) => !isHidden(item, c));
}

export function activeControlCount(c: ReaderControls): number {
	return (
		c.mutedSources.length + c.mutedWords.length + c.hiddenCategories.length
	);
}

function strings(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.filter((v): v is string => typeof v === "string" && v !== "");
}

/** Storage is user-editable: anything that is not a list of strings is dropped. */
export function parseControls(raw: unknown): ReaderControls {
	const o =
		raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	return {
		mutedSources: strings(o["mutedSources"]),
		mutedWords: strings(o["mutedWords"]),
		hiddenCategories: strings(o["hiddenCategories"]),
		readLater: strings(o["readLater"]),
	};
}

/** Adds `value` unless an accent/case-equivalent one is already listed. */
export function addUnique(list: string[], value: string): string[] {
	const v = value.trim();
	if (!v || list.some((x) => fold(x) === fold(v))) return list;
	return [...list, v];
}

export function removeFolded(list: string[], value: string): string[] {
	return list.filter((x) => fold(x) !== fold(value));
}
