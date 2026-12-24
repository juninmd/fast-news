import { useEffect, useState } from "react";

export interface TrendTerm {
	term: string;
	count: number;
	sources: number;
	previous: number;
	growth: number;
	score: number;
	hourly: number[];
	articleIds: string[];
	headlines?: Array<{ id: string; title: string; source: string }>;
}

export interface TrendTheme {
	theme: string;
	count: number;
	previous: number;
	growth: number;
	share: number;
}

export interface TrendReport {
	windowHours: number;
	totalArticles: number;
	terms: TrendTerm[];
	themes: TrendTheme[];
}

const inflight = new Map<string, Promise<TrendReport | null>>();

/** Shared in-flight request: panels on the same screen ask for the same window once. */
function fetchTrendReport(url: string): Promise<TrendReport | null> {
	const pending = inflight.get(url);
	if (pending) return pending;
	const run = fetch(url)
		.then(
			(r): Promise<TrendReport | null> =>
				r.ok ? r.json() : Promise.resolve(null),
		)
		.catch(() => null)
		.finally(() => inflight.delete(url));
	inflight.set(url, run);
	return run;
}

export function useTrends(hours: number, enabled = true) {
	const [report, setReport] = useState<TrendReport | null>(null);
	const [loading, setLoading] = useState(enabled);

	useEffect(() => {
		if (!enabled) return;
		let active = true;
		setLoading(true);
		fetchTrendReport(`/api/news/trends?hours=${hours}`).then((d) => {
			if (!active) return;
			if (d) setReport(d);
			setLoading(false);
		});
		return () => {
			active = false;
		};
	}, [hours, enabled]);

	return { report, loading };
}
