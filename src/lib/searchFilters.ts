import { fold } from "./readerControls";

export type DateRange = "any" | "24h" | "7d" | "30d";

export interface SearchFilterState {
	source: string;
	category: string;
	range: DateRange;
}

export const DEFAULT_SEARCH_FILTERS: SearchFilterState = {
	source: "",
	category: "",
	range: "any",
};

interface Filterable {
	source: string;
	category: string;
	publishedAt: Date | string | null;
}

const RANGE_MS: Record<Exclude<DateRange, "any">, number> = {
	"24h": 86_400_000,
	"7d": 7 * 86_400_000,
	"30d": 30 * 86_400_000,
};

export function activeSearchFilterCount(f: SearchFilterState): number {
	return [f.source, f.category, f.range !== "any"].filter(Boolean).length;
}

export function filterResults<T extends Filterable>(
	items: T[],
	f: SearchFilterState,
	now = Date.now(),
): T[] {
	if (activeSearchFilterCount(f) === 0) return items;
	return items.filter((item) => {
		if (f.source && item.source !== f.source) return false;
		if (f.category && item.category !== f.category) return false;
		if (f.range !== "any") {
			// new Date(null) is 1970, not an invalid date.
			const t = item.publishedAt
				? new Date(item.publishedAt).getTime()
				: Number.NaN;
			// An undated item cannot prove it is recent, so a date filter drops it.
			if (!Number.isFinite(t) || now - t > RANGE_MS[f.range]) return false;
		}
		return true;
	});
}

/** Distinct values with counts, most frequent first, for the filter menus. */
export function facet<T>(
	items: T[],
	pick: (item: T) => string,
): Array<{ value: string; count: number }> {
	const counts = new Map<string, number>();
	for (const item of items) {
		const v = pick(item);
		if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
	}
	return [...counts]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export interface Segment {
	text: string;
	match: boolean;
}

const MARKS = /[̀-ͯ]/g;

/**
 * Splits `text` around the query words, ignoring case and accents ("energia"
 * lights up "Energía"). Positions are mapped back to the original string, so
 * the visible text is never altered.
 */
export function splitHighlight(text: string, query: string): Segment[] {
	const words = [
		...new Set(
			fold(query)
				.split(/[^\p{L}\p{N}]+/u)
				.filter((w) => w.length >= 3),
		),
	];
	if (!text || words.length === 0) return [{ text, match: false }];

	let folded = "";
	const origin: number[] = [];
	for (let i = 0; i < text.length; i++) {
		const piece = (text[i] ?? "")
			.normalize("NFD")
			.replace(MARKS, "")
			.toLowerCase();
		for (let k = 0; k < piece.length; k++) origin.push(i);
		folded += piece;
	}

	const pattern = words
		.sort((a, b) => b.length - a.length)
		.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
		.join("|");
	const ranges: Array<[number, number]> = [];
	for (const m of folded.matchAll(new RegExp(pattern, "gu"))) {
		const start = origin[m.index ?? 0];
		const last = origin[(m.index ?? 0) + m[0].length - 1];
		if (start === undefined || last === undefined) continue;
		const prev = ranges[ranges.length - 1];
		if (prev && start <= prev[1]) prev[1] = Math.max(prev[1], last + 1);
		else ranges.push([start, last + 1]);
	}
	if (ranges.length === 0) return [{ text, match: false }];

	const out: Segment[] = [];
	let at = 0;
	for (const [s, e] of ranges) {
		if (s > at) out.push({ text: text.slice(at, s), match: false });
		out.push({ text: text.slice(s, e), match: true });
		at = e;
	}
	if (at < text.length) out.push({ text: text.slice(at), match: false });
	return out;
}
