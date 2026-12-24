import { useEffect, useMemo, useRef, useState } from "react";

export type TranslateLang = "off" | "pt" | "en" | "es";

/** The API answers at most this many ids per request. */
const MAX_IDS = 100;

interface TranslatedTitle {
	id: string;
	title: string;
	origin: string;
}

/**
 * Swaps article titles for their translation. The backend caches every title
 * forever and enforces a daily model budget, so each id is asked for once per
 * language, and anything it could not translate silently keeps its title.
 */
export function useTranslatedTitles<T extends { id: string; title: string }>(
	articles: T[],
	lang: TranslateLang,
): T[] {
	const [translated, setTranslated] = useState<Record<string, string>>({});
	const session = useRef({
		asked: new Set<string>(),
		stop: new AbortController(),
	});

	// Runs before the request below: another language starts from zero.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new language is the trigger
	useEffect(() => {
		const current = { asked: new Set<string>(), stop: new AbortController() };
		session.current = current;
		setTranslated({});
		return () => current.stop.abort();
	}, [lang]);

	useEffect(() => {
		if (lang === "off") return;
		const { asked, stop } = session.current;
		const missing = articles.map((a) => a.id).filter((id) => !asked.has(id));
		for (let i = 0; i < missing.length; i += MAX_IDS) {
			const ids = missing.slice(i, i + MAX_IDS);
			for (const id of ids) asked.add(id);
			fetch(`/api/translate?lang=${lang}&ids=${ids.join(",")}`, {
				signal: stop.signal,
			})
				.then((r) => {
					if (!r.ok) throw new Error(`HTTP ${r.status}`);
					return r.json();
				})
				.then((body: { data?: TranslatedTitle[] }) => {
					const found = (body.data ?? []).filter(
						(t) => t.origin !== "unavailable",
					);
					if (stop.signal.aborted || !found.length) return;
					setTranslated((before) => ({
						...before,
						...Object.fromEntries(found.map((t) => [t.id, t.title])),
					}));
				})
				.catch(() => {
					// The next page of the feed asks for these again.
					for (const id of ids) asked.delete(id);
				});
		}
	}, [articles, lang]);

	return useMemo(
		() =>
			lang === "off"
				? articles
				: articles.map((a) =>
						translated[a.id] ? { ...a, title: translated[a.id] as string } : a,
					),
		[articles, lang, translated],
	);
}
