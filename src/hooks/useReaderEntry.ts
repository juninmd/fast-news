import { useCallback, useEffect, useState } from "react";
import { readEntryLink } from "../mobile/entryLink";

const inReader = () =>
	(window.history.state as { fnReader?: boolean } | null)?.fnReader === true;

/**
 * The open article owns one history entry, so the browser's Back closes the
 * reader instead of leaving the site, and a reload keeps the article open.
 */
export function useReaderEntry() {
	const [articleId, setArticleId] = useState<string | null>(null);

	const open = useCallback((id: string) => {
		const url = `${window.location.pathname}?article=${encodeURIComponent(id)}`;
		if (inReader()) window.history.replaceState(window.history.state, "", url);
		else window.history.pushState({ fnReader: true }, "", url);
		setArticleId(id);
	}, []);

	const close = useCallback(() => {
		if (inReader()) window.history.back();
		else setArticleId(null);
	}, []);

	useEffect(() => {
		const onPop = () =>
			setArticleId(
				inReader() ? readEntryLink(window.location.search).articleId : null,
			);
		window.addEventListener("popstate", onPop);
		return () => window.removeEventListener("popstate", onPop);
	}, []);

	return { articleId, open, close };
}
