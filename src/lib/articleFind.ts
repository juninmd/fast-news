export interface MatchRange {
	start: number;
	end: number;
}

export interface MatchSegment {
	text: string;
	match: number | null;
}

const MARKS = /[\u0300-\u036f]/g;

function fold(text: string): string {
	return text.normalize("NFD").replace(MARKS, "").toLowerCase();
}

/**
 * Case- and accent-insensitive substring matches over `text`. The returned
 * positions always point into the original string, so highlighting never
 * modifies the article text.
 */
export function findMatches(text: string, query: string): MatchRange[] {
	const needle = fold(query).trim();
	if (!text || !needle) return [];

	let folded = "";
	const origin: number[] = [];
	for (let i = 0; i < text.length; i++) {
		const piece = fold(text[i] ?? "");
		for (let k = 0; k < piece.length; k++) origin.push(i);
		folded += piece;
	}

	const out: MatchRange[] = [];
	let from = 0;
	while (from <= folded.length - needle.length) {
		const at = folded.indexOf(needle, from);
		if (at === -1) break;
		const start = origin[at];
		const last = origin[at + needle.length - 1];
		if (start !== undefined && last !== undefined) {
			out.push({ start, end: last + 1 });
		}
		from = at + needle.length;
	}
	return out;
}

/** Splits the text into plain and highlighted segments, keeping match indexes. */
export function splitMatches(
	text: string,
	matches: MatchRange[],
): MatchSegment[] {
	const out: MatchSegment[] = [];
	let at = 0;
	for (let i = 0; i < matches.length; i++) {
		const m = matches[i];
		if (!m || m.start < at || m.end > text.length || m.start >= m.end) continue;
		if (m.start > at) out.push({ text: text.slice(at, m.start), match: null });
		out.push({ text: text.slice(m.start, m.end), match: i });
		at = m.end;
	}
	if (at < text.length) out.push({ text: text.slice(at), match: null });
	return out;
}
