import { API } from "./push";

export interface SearchHit {
	title: string;
	url: string;
	source: string;
	summary: string;
	publishedAt: string | null;
}

export const MIN_QUERY = 3;

export const searchUrl = (q: string, api = API): string =>
	`${api}/api/news/search?q=${encodeURIComponent(q.trim())}`;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The API is remote: keep only well-formed http(s) hits and never trust a field's type. */
export function normalizeHits(json: unknown): SearchHit[] {
	const data = (json as { data?: unknown } | null)?.data;
	if (!Array.isArray(data)) return [];
	const hits: SearchHit[] = [];
	for (const r of data as Record<string, unknown>[]) {
		const url = str(r?.["url"]);
		const title = str(r?.["title"]).trim();
		if (!title || !/^https?:\/\//.test(url)) continue;
		hits.push({
			title,
			url,
			source: str(r["source"]),
			summary: str(r["summary"]).slice(0, 240),
			publishedAt: str(r["published_at"]) || null,
		});
	}
	return hits;
}

export async function searchAll(
	q: string,
	signal?: AbortSignal,
): Promise<SearchHit[]> {
	const res = await fetch(searchUrl(q), signal ? { signal } : {});
	if (!res.ok) throw new Error(`search: HTTP ${res.status}`);
	return normalizeHits(await res.json());
}
