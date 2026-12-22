import { useCallback, useEffect, useRef, useState } from "react";
import { readEntryLink, seedFromId } from "./entryLink";
import type { MobileArticle } from "./types";

const inReader = () =>
	(window.history.state as { fnReader?: boolean } | null)?.fnReader === true;

/**
 * The open article owns one history entry, so the browser's back gesture closes
 * the reader instead of leaving the app, and a reload keeps the article open.
 */
export function useReaderHistory() {
	const [reading, setReading] = useState<MobileArticle | null>(null);
	const last = useRef<MobileArticle | null>(null);

	const open = useCallback((article: MobileArticle) => {
		last.current = article;
		if (!inReader())
			window.history.pushState(
				{ fnReader: true },
				"",
				`${window.location.pathname}?article=${encodeURIComponent(article.id)}`,
			);
		setReading(article);
	}, []);

	const close = useCallback(() => {
		if (inReader()) window.history.back();
		else setReading(null);
	}, []);

	useEffect(() => {
		const onPop = () => {
			const id = inReader()
				? readEntryLink(window.location.search).articleId
				: null;
			if (!id) setReading(null);
			else setReading(last.current?.id === id ? last.current : seedFromId(id));
		};
		window.addEventListener("popstate", onPop);
		return () => window.removeEventListener("popstate", onPop);
	}, []);

	return { reading, open, close };
}
