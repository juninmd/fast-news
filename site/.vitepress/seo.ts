import type { HeadConfig } from "vitepress";

const EDITION_PAGE = /^edicoes\/\d{4}-\d{2}-\d{2}-[a-z]+\.md$/;
const IMG = /<img[^>]+src="(https?:\/\/[^"]+)"/;

export const escapeXml = (s: string): string =>
	s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");

/** Link-preview tags for an edition page; empty for any other page. */
export function socialHead(opts: {
	relativePath: string;
	title: string;
	description: string;
	html: string;
	siteUrl: string;
	base: string;
}): HeadConfig[] {
	if (!EDITION_PAGE.test(opts.relativePath)) return [];
	const url = `${opts.siteUrl}${opts.base}${opts.relativePath.replace(/\.md$/, "")}`;
	const image =
		opts.html.match(IMG)?.[1] ??
		`${opts.siteUrl}${opts.base}icons/icon-512.png`;
	const meta = (k: "property" | "name", n: string, c: string): HeadConfig => [
		"meta",
		{ [k]: n, content: c },
	];
	return [
		meta("property", "og:type", "article"),
		meta("property", "og:site_name", "O Fio"),
		meta("property", "og:title", opts.title),
		meta("property", "og:description", opts.description),
		meta("property", "og:url", url),
		meta("property", "og:image", image),
		meta("name", "twitter:card", "summary_large_image"),
	];
}

export interface FeedEntry {
	slug: string;
	title: string;
	description: string;
	date: string;
}

const KIND_ORDER: Record<string, number> = {
	manha: 1,
	meiodia: 2,
	tarde: 3,
	noite: 4,
	especial: 5,
};

/** Newest first: by day, then by the edition's time of day. */
export function sortEntries(list: FeedEntry[]): FeedEntry[] {
	const key = (e: FeedEntry) =>
		`${e.date}-${KIND_ORDER[e.slug.split("-").pop() ?? ""] ?? 0}`;
	return [...list].sort((a, b) => key(b).localeCompare(key(a)));
}

export function buildFeed(
	entries: FeedEntry[],
	opts: { siteUrl: string; base: string; limit?: number },
): string {
	const site = `${opts.siteUrl}${opts.base}`;
	const items = sortEntries(entries)
		.slice(0, opts.limit ?? 30)
		.map((e) => {
			const link = `${site}edicoes/${e.slug}`;
			return `    <item>
      <title>${escapeXml(e.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${new Date(`${e.date}T12:00:00-03:00`).toUTCString()}</pubDate>
      <description>${escapeXml(e.description)}</description>
    </item>`;
		})
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>O Fio</title>
    <link>${escapeXml(site)}</link>
    <description>Cada edição do fast-news vira um artigo para reler quando quiser.</description>
    <language>pt-BR</language>
${items}
  </channel>
</rss>
`;
}

/** Reads title and description from the YAML frontmatter the backend writes. */
export function parseFrontmatter(src: string): {
	title: string;
	description: string;
} {
	const block = src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
	const field = (name: string) => {
		const m =
			block.match(new RegExp(`^${name}:\\s*(.*)$`, "m"))?.[1]?.trim() ?? "";
		return m.replace(/^"(.*)"$/, "$1").replace(/\\"/g, '"');
	};
	return { title: field("title"), description: field("description") };
}
