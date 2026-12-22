import type { MobileArticle, Tab } from "./types";

/** Views of the desktop app (PWA shortcuts, shared links) and the tab that shows them here. */
const VIEW_TABS: Record<string, Tab> = {
	words: "trending",
	bookmarks: "saved",
	readlater: "saved",
	history: "saved",
};

export interface EntryLink {
	/** Telegram sends ?id=, Web Push sends ?article=. */
	articleId: string | null;
	tab: Tab | null;
	/** Text received through the manifest's share_target. */
	shared: string | null;
}

export function readEntryLink(search: string): EntryLink {
	const q = new URLSearchParams(search);
	const shared = (
		q.get("share_title") ||
		q.get("share_text") ||
		q.get("share_url") ||
		""
	).trim();
	return {
		articleId: q.get("id") || q.get("article") || null,
		tab: VIEW_TABS[q.get("view") ?? ""] ?? null,
		shared: shared.slice(0, 200) || null,
	};
}

/** Only the id is known from a link; the reader fetches the rest. */
export function seedFromId(id: string): MobileArticle {
	return { id, title: "", url: "", source: "", category: "", publishedAt: "" };
}
