const STORAGE_KEY = "newsai_bookmarks";

export function getBookmarks() {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		const parsed = stored ? JSON.parse(stored) : [];
		// A non-array value (hand-edited or from another app) would crash the callers.
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function saveBookmarks(bookmarks) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
	} catch {
		// storage blocked or full: the save is lost, the click must not crash
	}
}
