const STORAGE_KEY = "newsai_bookmarks";

export function getBookmarks() {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		return stored ? JSON.parse(stored) : [];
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
