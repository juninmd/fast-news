export interface ReadableArticle {
	title?: string | null;
	summary?: string | null;
	content?: string | null;
}

/**
 * Text spoken by the reader: the title followed by the full body (or the
 * summary when the article has no content).
 */
export function readAloudText(article: ReadableArticle): string {
	const title = article.title?.trim() ?? "";
	const body = article.content?.trim() || article.summary?.trim() || "";
	if (!title) return body;
	if (!body || body === title) return title;
	const separator = /[.!?…:;]$/.test(title) ? " " : ". ";
	return `${title}${separator}${body}`;
}
