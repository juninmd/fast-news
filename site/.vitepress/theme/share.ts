/** Permalink to a story heading; the id is VitePress's own slug of the heading. */
export function storyUrl(href: string, id: string): string {
	const u = new URL(href);
	u.hash = id;
	return u.toString();
}

/** Native share sheet where there is one, else the clipboard. Returns what happened. */
export async function shareStory(
	url: string,
	title: string,
	nav: Pick<Navigator, "share" | "clipboard"> | undefined = typeof navigator ===
	"undefined"
		? undefined
		: navigator,
): Promise<"shared" | "copied" | "failed"> {
	try {
		if (nav?.share) {
			await nav.share({ title, url });
			return "shared";
		}
		await nav?.clipboard.writeText(url);
		return nav?.clipboard ? "copied" : "failed";
	} catch (err) {
		// A dismissed share sheet is not an error worth reporting.
		return (err as Error).name === "AbortError" ? "shared" : "failed";
	}
}
