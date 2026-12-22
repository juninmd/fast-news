import { useCallback, useEffect, useRef, useState } from "react";
import { type NewsArticle, toNewsArticle } from "./useNews";

/** Newest saved first; the feed pages, so this list does too. */
const PAGE = 24;

type Entry = NewsArticle | "missing" | "failed";

/**
 * Articles by id, for lists the reader keeps (saved, read later). Those ids are
 * usually far from the loaded feed page, so anything not in `loaded` is fetched.
 */
export function useArticlesByIds(
	ids: string[],
	loaded: NewsArticle[],
	enabled: boolean,
) {
	const [fetched, setFetched] = useState<Record<string, Entry>>({});
	const [limit, setLimit] = useState(PAGE);
	const requested = useRef(new Set<string>());

	const known = new Map(loaded.map((a) => [a.id, a]));
	const page = ids.slice(0, limit);
	const wanted = enabled
		? page.filter((id) => !known.has(id) && !fetched[id]).join(",")
		: "";

	useEffect(() => {
		for (const id of wanted.split(",").filter(Boolean)) {
			if (requested.current.has(id)) continue;
			requested.current.add(id);
			fetch(`/api/news/${encodeURIComponent(id)}`)
				.then(async (r): Promise<Entry> => {
					if (r.status === 404) return "missing";
					if (!r.ok) return "failed";
					return toNewsArticle(await r.json());
				})
				.catch((): Entry => "failed")
				.then((entry) => {
					requested.current.delete(id);
					setFetched((prev) => ({ ...prev, [id]: entry }));
				});
		}
	}, [wanted]);

	const articles: NewsArticle[] = [];
	let failed = 0;
	let missing = 0;
	for (const id of page) {
		const entry = known.get(id) ?? fetched[id];
		if (entry === "failed") failed++;
		else if (entry === "missing") missing++;
		else if (entry) articles.push(entry);
	}

	const retry = useCallback(
		() =>
			setFetched((prev) =>
				Object.fromEntries(
					Object.entries(prev).filter(([, e]) => e !== "failed"),
				),
			),
		[],
	);
	const showMore = useCallback(() => setLimit((n) => n + PAGE), []);

	return {
		articles,
		loading: wanted !== "",
		failed,
		missing,
		hasMore: ids.length > limit,
		retry,
		showMore,
	};
}
