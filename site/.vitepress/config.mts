import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";
import { compareDesc, editionLabel, editionPager, isEdition } from "./editions";
import { searchableMarkdown } from "./searchIndex";
import { buildFeed, type FeedEntry, parseFrontmatter, socialHead } from "./seo";

// head URLs are not prefixed by VitePress, so they are built from the base here.
const BASE = process.env["VITEPRESS_BASE"] ?? "/fast-news/";
const SITE_URL = (
	process.env["SITE_URL"] ?? "https://juninmd.github.io"
).replace(/\/$/, "");
const here = dirname(fileURLToPath(import.meta.url));
/** Every published edition, newest first. */
const editions = readdirSync(resolve(here, "../edicoes"))
	.filter(isEdition)
	.map((f) => f.replace(/\.md$/, ""))
	.sort(compareDesc);

/** Sidebar of every published edition, newest first, grouped by month. */
function sidebar() {
	const months = new Map<string, { text: string; link: string }[]>();
	for (const slug of editions) {
		const month = slug.slice(0, 7);
		const items = months.get(month) ?? [];
		items.push({ text: editionLabel(slug), link: `/edicoes/${slug}` });
		months.set(month, items);
	}
	return [...months].map(([text, items], i) => ({
		text,
		collapsed: i > 0,
		items,
	}));
}

export default defineConfig({
	lang: "pt-BR",
	title: "O Fio",
	description:
		"Arquivo do jornal O Fio: cada edição do fast-news vira um artigo para reler depois.",
	base: BASE,
	ignoreDeadLinks: true,
	cleanUrls: true,
	// Remote news photos: many CDNs block hotlinks that carry a Referer.
	head: [
		["meta", { name: "referrer", content: "no-referrer" }],
		["link", { rel: "manifest", href: `${BASE}manifest.webmanifest` }],
		[
			"link",
			{
				rel: "alternate",
				type: "application/rss+xml",
				title: "O Fio",
				href: `${BASE}feed.xml`,
			},
		],
		["link", { rel: "icon", type: "image/svg+xml", href: `${BASE}icon.svg` }],
		[
			"link",
			{ rel: "apple-touch-icon", href: `${BASE}icons/apple-touch-icon.png` },
		],
		["meta", { name: "theme-color", content: "#0f0f0f" }],
		["meta", { name: "mobile-web-app-capable", content: "yes" }],
		["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
		["meta", { name: "apple-mobile-web-app-title", content: "O Fio" }],
	],
	lastUpdated: true,
	transformPageData: (pageData) => {
		const pager = editionPager(
			pageData.relativePath.replace(/^edicoes\/|\.md$/g, ""),
			editions,
		);
		if (pager) Object.assign(pageData.frontmatter, pager);
	},
	transformHead: ({ pageData, page, content }) =>
		socialHead({
			relativePath: page,
			title: pageData.title,
			description: pageData.description,
			html: content,
			siteUrl: SITE_URL,
			base: BASE,
		}),
	buildEnd: ({ outDir }) => {
		const dir = resolve(here, "../edicoes");
		const entries: FeedEntry[] = editions.map((slug) => {
			const fm = parseFrontmatter(
				readFileSync(resolve(dir, `${slug}.md`), "utf8"),
			);
			return { slug, date: slug.slice(0, 10), ...fm };
		});
		writeFileSync(
			resolve(outDir, "feed.xml"),
			buildFeed(entries, { siteUrl: SITE_URL, base: BASE }),
		);
	},
	srcExclude: ["**/README.md"],
	themeConfig: {
		nav: [
			{ text: "Última edição", link: "/ultima" },
			{ text: "Arquivo", link: "/arquivo" },
			{ text: "Busca", link: "/busca" },
		],
		sidebar: { "/edicoes/": sidebar() },
		outline: { label: "Nesta edição", level: [2, 3] },
		docFooter: { prev: "Edição anterior", next: "Próxima edição" },
		lastUpdated: { text: "Publicado em" },
		search: {
			provider: "local",
			options: {
				// Full editions made the index 140 MB: see searchIndex.ts.
				_render: (src, env, md) =>
					md.render(searchableMarkdown(src, env.relativePath), env),
				translations: {
					button: { buttonText: "Buscar", buttonAriaLabel: "Buscar" },
					modal: {
						noResultsText: "Nada encontrado para",
						footer: {
							selectText: "abrir",
							navigateText: "navegar",
							closeText: "fechar",
						},
					},
				},
			},
		},
		socialLinks: [
			{ icon: "github", link: "https://github.com/juninmd/fast-news" },
		],
	},
});
