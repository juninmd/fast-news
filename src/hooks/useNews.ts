import { useCallback, useEffect, useRef, useState } from "react";

export interface NewsArticle {
	id: string;
	title: string;
	excerpt?: string;
	url: string;
	source: string;
	category: string;
	company?: string;
	/** Null when the source gave no date: it must not read as just published. */
	publishedAt: Date | null;
	imageUrl?: string;
	videoUrl?: string;
	/** Source word count, used for the estimated reading time. */
	wordCount?: number;
	/** Distinct outlets reporting the same story (1 = only this one). */
	sourceCount: number;
	/** Other outlets on the same story, newest first. */
	alsoIn: CoverageLink[];
}

export interface CoverageLink {
	id: string;
	source: string;
	title: string;
	url: string;
	publishedAt: string;
}

type ApiArticle = {
	id: string;
	title: string;
	summary?: string;
	excerpt?: string;
	content?: string;
	url: string;
	source: string;
	category: string;
	company?: string | null;
	published_at?: string;
	publishedAt?: string;
	image_url?: string | null;
	imageUrl?: string | null;
	video_url?: string | null;
	word_count?: number | null;
	source_count?: number;
	also_in?: CoverageLink[];
};

interface UseNewsOptions {
	category?: string;
	company?: string;
	limit?: number;
	minCredibility?: number;
	politicalBias?: string;
	excludeMilitant?: boolean;
	/** Fold the same story from several outlets into one entry. Default true. */
	group?: boolean;
	/** "ai" keeps only AI-related articles. */
	scope?: "all" | "ai";
}

interface UseNewsReturn {
	articles: NewsArticle[];
	loading: boolean;
	error: Error | null;
	refetch: () => Promise<void>;
	loadMore: () => Promise<void>;
	hasMore: boolean;
}

export function useNews(options: UseNewsOptions = {}): UseNewsReturn {
	const [articles, setArticles] = useState<NewsArticle[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<Error | null>(null);
	// Keyset cursor of the last page; offsets shift when new articles arrive.
	const [cursor, setCursor] = useState<string | null>(null);
	const [hasMore, setHasMore] = useState(true);
	// Newest request wins: a slow answer for an old filter must not overwrite
	// the list the reader is looking at.
	const requestId = useRef(0);
	const loadingMore = useRef(false);

	const fetchArticles = useCallback(
		async (after: string | null, append = false): Promise<boolean> => {
			const mine = ++requestId.current;
			try {
				setLoading(!append);
				setError(null);

				const params = new URLSearchParams({
					limit: (options.limit || 20).toString(),
				});
				if (after) params.set("cursor", after);
				if (options.category && options.category !== "Todas") {
					params.set("category", options.category);
				}
				if (options.company && options.company !== "Todas") {
					params.set("company", options.company);
				}
				if (options.minCredibility) {
					params.set("minCredibility", options.minCredibility.toString());
				}
				if (options.politicalBias && options.politicalBias !== "all") {
					params.set("politicalBias", options.politicalBias);
				}
				if (options.excludeMilitant) {
					params.set("excludeMilitant", "true");
				}
				if (options.group ?? true) {
					params.set("group", "true");
				}
				if (options.scope === "ai") {
					params.set("scope", "ai");
				}

				const response = await fetch(`/api/news?${params}`);
				if (!response.ok) throw new Error("Failed to fetch articles");

				const data = await response.json();
				if (mine !== requestId.current) return false;
				const newArticles = (data.articles || data.data || []).map(
					toNewsArticle,
				);

				// Grouped stories can still repeat across pages; keep the first.
				setArticles((prev) => {
					if (!append) return newArticles;
					const have = new Set(prev.map((a) => a.id));
					return [...prev, ...newArticles.filter((a) => !have.has(a.id))];
				});
				const next: string | null = data.nextCursor ?? null;
				setCursor(next);
				setHasMore(next !== null);
				return true;
			} catch (err) {
				if (mine !== requestId.current) return false;
				setError(err instanceof Error ? err : new Error("Unknown error"));
				return false;
			} finally {
				if (mine === requestId.current) setLoading(false);
			}
		},
		[
			options.category,
			options.company,
			options.limit,
			options.minCredibility,
			options.politicalBias,
			options.excludeMilitant,
			options.group,
			options.scope,
		],
	);

	useEffect(() => {
		fetchArticles(null, false);
	}, [fetchArticles]);

	const refetch = useCallback(async () => {
		await fetchArticles(null, false);
	}, [fetchArticles]);

	const loadMore = useCallback(async () => {
		if (!hasMore || !cursor || loading || loadingMore.current) return;
		loadingMore.current = true;
		try {
			// The cursor only advances on success, so a retry asks for the same page.
			await fetchArticles(cursor, true);
		} finally {
			loadingMore.current = false;
		}
	}, [cursor, hasMore, loading, fetchArticles]);

	return { articles, loading, error, refetch, loadMore, hasMore };
}

export function toNewsArticle(article: ApiArticle): NewsArticle {
	const published = article.published_at ?? article.publishedAt;
	return {
		id: article.id,
		title: article.title,
		excerpt:
			article.excerpt ?? article.summary ?? article.content?.slice(0, 220),
		url: article.url,
		source: article.source,
		category: article.category,
		company: article.company ?? undefined,
		publishedAt: published ? new Date(published) : null,
		imageUrl: article.image_url ?? article.imageUrl ?? undefined,
		videoUrl: article.video_url ?? undefined,
		wordCount:
			typeof article.word_count === "number" && article.word_count > 0
				? article.word_count
				: undefined,
		sourceCount: article.source_count ?? 1,
		alsoIn: article.also_in ?? [],
	};
}
