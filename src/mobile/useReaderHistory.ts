import { useCallback, useRef } from "react";
import { useReaderEntry } from "../hooks/useReaderEntry";
import { seedFromId } from "./entryLink";
import type { MobileArticle } from "./types";

/** useReaderEntry, plus the card's data so the reader opens already filled in. */
export function useReaderHistory() {
	const { articleId, open: openEntry, close } = useReaderEntry();
	const last = useRef<MobileArticle | null>(null);

	const open = useCallback(
		(article: MobileArticle) => {
			last.current = article;
			openEntry(article.id);
		},
		[openEntry],
	);

	let reading: MobileArticle | null = null;
	if (articleId) {
		// After a reload only the id is known; keep one object per article.
		if (last.current?.id !== articleId) last.current = seedFromId(articleId);
		reading = last.current;
	}

	return { reading, open, close };
}
