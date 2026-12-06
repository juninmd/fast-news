import { canonicalUrl } from "./textSimilarity.js";

type Row = {
	id: string;
	guid: string;
	url: string;
	canonical_url: string | null;
};
type QueryFn = (sql: string, params: unknown[]) => Promise<{ rows: Row[] }>;
type Lookup = { guid: string; url: string };

/**
 * Exact-duplicate lookup for a whole feed batch in one query. Ingestion used
 * to run one SELECT per candidate (~1.400 round trips a day, most of them
 * for articles already stored). Matches the same columns as before: guid,
 * url or canonical url.
 */
export async function findExistingArticles(
	articles: readonly Lookup[],
	run: QueryFn,
): Promise<(article: Lookup) => string | undefined> {
	const usable = articles.filter((a) => a.guid && a.url);
	if (!usable.length) return () => undefined;
	const guids = [...new Set(usable.map((a) => a.guid))];
	const urls = [...new Set(usable.map((a) => a.url))];
	const canonicals = [...new Set(usable.map((a) => canonicalUrl(a.url)))];
	const { rows } = await run(
		`SELECT id, guid, url, canonical_url FROM news_articles
		  WHERE guid = ANY($1::text[]) OR url = ANY($2::text[]) OR canonical_url = ANY($3::text[])`,
		[guids, urls, canonicals],
	);
	const byGuid = new Map<string, string>();
	const byUrl = new Map<string, string>();
	const byCanonical = new Map<string, string>();
	for (const row of rows) {
		byGuid.set(row.guid, row.id);
		byUrl.set(row.url, row.id);
		if (row.canonical_url) byCanonical.set(row.canonical_url, row.id);
	}
	return (a) =>
		byGuid.get(a.guid) ??
		byUrl.get(a.url) ??
		byCanonical.get(canonicalUrl(a.url));
}
