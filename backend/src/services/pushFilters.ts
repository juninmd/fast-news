import type { EditionDraft } from "../editions/types.js";

/** What a subscriber wants to hear about; null means every edition. */
export interface PushFilters {
	sections: string[];
	keywords: string[];
}

/** What an edition contains, for matching against subscriber filters. */
export interface PushTarget {
	sections: string[];
	text: string;
}

const MAX_SECTIONS = 12;
const MAX_KEYWORDS = 8;
const MAX_LEN = 40;

const norm = (s: string): string =>
	s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

function cleanList(raw: unknown, max: number): string[] | undefined {
	if (raw === undefined || raw === null) return [];
	if (!Array.isArray(raw)) return undefined;
	const seen = new Set<string>();
	const out: string[] = [];
	for (const item of raw) {
		if (typeof item !== "string") return undefined;
		const v = item.trim();
		const key = norm(v);
		if (!v || v.length > MAX_LEN || seen.has(key)) continue;
		seen.add(key);
		out.push(v);
	}
	return out.slice(0, max);
}

/** Undefined when the shape is wrong (caller answers 400); null when nothing is selected. */
export function parseFilters(raw: unknown): PushFilters | null | undefined {
	if (raw === undefined || raw === null) return null;
	if (typeof raw !== "object" || Array.isArray(raw)) return undefined;
	const o = raw as Record<string, unknown>;
	const sections = cleanList(o["sections"], MAX_SECTIONS);
	const keywords = cleanList(o["keywords"], MAX_KEYWORDS);
	if (!sections || !keywords) return undefined;
	return sections.length || keywords.length ? { sections, keywords } : null;
}

/** A stored value that no longer parses behaves as "everything": never drop a subscriber silently. */
export function matchesTarget(
	filters: PushFilters | null | undefined,
	target: PushTarget,
): boolean {
	const f = parseFilters(filters);
	if (!f) return true;
	const sections = new Set(target.sections.map(norm));
	if (f.sections.some((s) => sections.has(norm(s)))) return true;
	const text = norm(target.text);
	return f.keywords.some((k) => keywordPattern(norm(k)).test(text));
}

const escapeRegExp = (s: string): string =>
	s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A keyword starts a word ("dolar" finds "dolares"), so "ia" no longer fires on
 * "Bahia" or "noticias". Up to 3 letters it is an acronym and must be the whole
 * word: "PT" must not match "pts" or "Apto".
 */
function keywordPattern(k: string): RegExp {
	const end = k.length <= 3 ? "(?![\\p{L}\\p{N}])" : "";
	return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(k)}${end}`, "u");
}

export function editionPushTarget(draft: EditionDraft): PushTarget {
	const titles = [
		draft.manchete.titulo,
		...draft.destaques.map((s) => s.titulo),
		...draft.secoes.flatMap((s) => [
			...s.materias.map((m) => m.titulo),
			...s.notas,
		]),
	];
	return { sections: draft.secoes.map((s) => s.nome), text: titles.join("\n") };
}
