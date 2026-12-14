// Sections of the O Fio editions a reader can pick for alerts; empty = every edition.
export const SECTION_OPTIONS = [
	"Política",
	"Economia",
	"Tecnologia",
	"Segurança",
	"AI Frontier",
	"Cripto",
	"Mundo",
	"Brasil",
	"Esportes",
	"Saúde",
	"Ciência",
	"Entretenimento",
] as const;

export interface PushFilters {
	sections: string[];
	keywords: string[];
}

const KEY = "ofio:push-filters";
const MAX_KEYWORDS = 8;

export const parseKeywords = (raw: string): string[] =>
	[
		...new Set(
			raw
				.split(/[,\n]/)
				.map((k) => k.trim())
				.filter((k) => k && k.length <= 40),
		),
	].slice(0, MAX_KEYWORDS);

export function loadFilters(
	storage: Pick<Storage, "getItem"> | undefined = safeStorage(),
): PushFilters {
	try {
		const v = JSON.parse(
			storage?.getItem(KEY) ?? "null",
		) as Partial<PushFilters> | null;
		const strs = (a: unknown) =>
			Array.isArray(a)
				? a.filter((x): x is string => typeof x === "string")
				: [];
		return { sections: strs(v?.sections), keywords: strs(v?.keywords) };
	} catch {
		return { sections: [], keywords: [] };
	}
}

export function saveFilters(
	f: PushFilters,
	storage: Pick<Storage, "setItem"> | undefined = safeStorage(),
): void {
	try {
		storage?.setItem(KEY, JSON.stringify(f));
	} catch {
		// Storage full or blocked: the server copy still holds the choice.
	}
}

function safeStorage(): Storage | undefined {
	try {
		return typeof localStorage === "undefined" ? undefined : localStorage;
	} catch {
		return undefined;
	}
}
