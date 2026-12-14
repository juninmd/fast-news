import { describe, expect, it } from "vitest";
import { buildFeed, escapeXml, parseFrontmatter, socialHead } from "./seo";

const base = { siteUrl: "https://x.test", base: "/fast-news/" };

describe("socialHead", () => {
	const page = (relativePath: string, html = "") =>
		socialHead({ relativePath, title: "T", description: "D", html, ...base });
	it("uses the first remote image of the edition as the preview", () => {
		const tags = page(
			"edicoes/2026-12-13-noite.md",
			'<p><img src="https://cdn.test/a.jpg" alt=""></p>',
		);
		expect(tags).toContainEqual([
			"meta",
			{ property: "og:image", content: "https://cdn.test/a.jpg" },
		]);
		expect(tags).toContainEqual([
			"meta",
			{
				property: "og:url",
				content: "https://x.test/fast-news/edicoes/2026-12-13-noite",
			},
		]);
	});
	it("falls back to the site icon when the edition has no image", () => {
		expect(page("edicoes/2026-12-13-noite.md")).toContainEqual([
			"meta",
			{
				property: "og:image",
				content: "https://x.test/fast-news/icons/icon-512.png",
			},
		]);
	});
	it("adds nothing outside editions", () => {
		expect(page("arquivo.md")).toEqual([]);
	});
});

describe("buildFeed", () => {
	const entries = [
		{
			slug: "2026-12-13-manha",
			title: "Manhã & cia",
			description: "a",
			date: "2026-12-13",
		},
		{
			slug: "2026-12-13-noite",
			title: "Noite",
			description: "b <b>",
			date: "2026-12-13",
		},
		{
			slug: "2026-12-12-noite",
			title: "Ontem",
			description: "c",
			date: "2026-12-12",
		},
	];
	it("lists the newest edition first and escapes markup", () => {
		const xml = buildFeed(entries, base);
		expect(xml.indexOf("Noite")).toBeLessThan(xml.indexOf("Manhã"));
		expect(xml.indexOf("Manhã")).toBeLessThan(xml.indexOf("Ontem"));
		expect(xml).toContain("Manhã &amp; cia");
		expect(xml).toContain("b &lt;b&gt;");
		expect(xml).toContain("https://x.test/fast-news/edicoes/2026-12-13-noite");
	});
	it("respects the limit", () => {
		expect(
			buildFeed(entries, { ...base, limit: 1 }).match(/<item>/g),
		).toHaveLength(1);
	});
});

describe("parseFrontmatter", () => {
	it("reads quoted values with escaped quotes", () => {
		const src =
			'---\ntitle: "O Fio — Noite"\ndescription: "Ele disse \\"oi\\""\n---\n# x';
		expect(parseFrontmatter(src)).toEqual({
			title: "O Fio — Noite",
			description: 'Ele disse "oi"',
		});
	});
	it("returns empty strings without frontmatter", () => {
		expect(parseFrontmatter("# x")).toEqual({ title: "", description: "" });
	});
});

describe("escapeXml", () => {
	it("escapes the five XML entities", () => {
		expect(escapeXml(`<a href="x">'&'</a>`)).toBe(
			"&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;",
		);
	});
});
