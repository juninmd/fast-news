import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export interface StoryNode {
	id: string;
	title: string;
	summary: string | null;
	category: string;
	status: string;
	impactLevel: "low" | "medium" | "high" | "critical";
	worldImpact: string | null;
	financialSignal: "bullish" | "bearish" | "neutral" | null;
	affectedAssets: string[];
	firstSeenAt: string;
	lastUpdatedAt: string;
	articleCount: number;
}

export interface ArticleNode {
	id: string;
	title: string;
	source: string;
	category: string;
	publishedAt: string | null;
	url: string;
	sentiment: number;
}

export interface GraphEdge {
	source: string;
	target: string;
	similarity: number;
	relationType: string;
}

export interface TimelineEvent {
	id: string;
	eventType: string;
	headline: string;
	whatChanged: string | null;
	occurredAt: string;
	articleId: string | null;
}

export interface StoryDetail {
	story: StoryNode;
	articles: ArticleNode[];
	edges: GraphEdge[];
	timeline: TimelineEvent[];
}

export interface GlobalGraph {
	nodes: ArticleNode[];
	edges: GraphEdge[];
	stories: StoryNode[];
}

/** An error body parses as JSON too: without the status check it would be rendered as data. */
async function getJson(path: string) {
	const res = await window.fetch(`${API_BASE}${path}`);
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	return res.json();
}

export function useStories(category?: string, enabled = true) {
	const [stories, setStories] = useState<StoryNode[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<Error | null>(null);
	// Switching categories fast must not let a slower, older response win.
	const latest = useRef(0);

	const fetchStories = useCallback(async () => {
		const request = ++latest.current;
		try {
			setLoading(true);
			setError(null);
			const params = new URLSearchParams({ limit: "30" });
			if (category && category !== "Todas") params.set("category", category);
			const data = await getJson(`/api/stories?${params}`);
			if (request === latest.current) setStories(data.data ?? []);
		} catch (e) {
			if (request === latest.current) setError(e as Error);
		} finally {
			if (request === latest.current) setLoading(false);
		}
	}, [category]);

	useEffect(() => {
		if (!enabled) return;
		fetchStories();
		return () => {
			latest.current++;
		};
	}, [fetchStories, enabled]);

	return { stories, loading, error, refetch: fetchStories };
}

export function useStoryDetail(storyId: string | null) {
	const [detail, setDetail] = useState<StoryDetail | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<Error | null>(null);

	useEffect(() => {
		if (!storyId) {
			setDetail(null);
			setLoading(false);
			setError(null);
			return;
		}
		let active = true;
		setLoading(true);
		setError(null);
		getJson(`/api/stories/${storyId}`)
			.then((d) => {
				if (active) setDetail(d);
			})
			.catch((e) => {
				if (!active) return;
				setDetail(null);
				setError(e as Error);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [storyId]);

	return { detail, loading, error };
}

export function useGlobalGraph(category?: string, enabled = true) {
	const [graph, setGraph] = useState<GlobalGraph | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<Error | null>(null);

	useEffect(() => {
		if (!enabled) return;
		setError(null);
		const params = new URLSearchParams();
		if (category && category !== "Todas") params.set("category", category);
		let active = true;
		getJson(`/api/stories/graph?${params}`)
			.then((g) => {
				if (active) setGraph(g);
			})
			.catch((e) => {
				if (!active) return;
				setGraph(null);
				setError(e as Error);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [category, enabled]);

	return { graph, loading, error };
}
