import { describe, expect, it, vi } from "vitest";

vi.mock("../database/client.js", () => ({ query: vi.fn() }));

const { buildOpml, parseOpml } = await import("./opml.js");

describe("OPML", () => {
	const feeds = [
		{ title: "A & B", url: "https://a.test/feed?x=1&y=2", category: "IA" },
		{ title: "C", url: "https://c.test/rss", category: "Tecnologia" },
		{ title: "D", url: "https://d.test/rss" },
	];

	it("round-trips feeds with their category and escaping", () => {
		const parsed = parseOpml(buildOpml(feeds));
		expect(parsed).toEqual([
			{ title: "D", url: "https://d.test/rss", category: "Geral" },
			{ title: "A & B", url: "https://a.test/feed?x=1&y=2", category: "IA" },
			{ title: "C", url: "https://c.test/rss", category: "Tecnologia" },
		]);
	});

	it("reads nested folders and ignores non-http or duplicate urls", () => {
		const xml = `<opml><body>
		  <outline text="Dev"><outline text="Sub"><outline type="rss" text="X" xmlUrl="https://x.test/f"/></outline>
		    <outline type="rss" text="Y" xmlUrl="https://x.test/f"/>
		    <outline type="rss" text="Z" xmlUrl="javascript:alert(1)"/>
		  </outline>
		  <outline type="rss" text="W" xmlUrl="https://w.test/f"/>
		</body></opml>`;
		expect(parseOpml(xml)).toEqual([
			{ title: "X", url: "https://x.test/f", category: "Sub" },
			{ title: "W", url: "https://w.test/f" },
		]);
	});

	it("returns nothing for garbage", () => {
		expect(parseOpml("not xml")).toEqual([]);
	});

	it("reads hex entities and survives out-of-range numeric entities", () => {
		const xml = `<opml><body>
		  <outline type="rss" text="A &#x26; B &#999999999; &#xD800;" xmlUrl="https://x.test/f?a=1&amp;b=2"/>
		</body></opml>`;
		expect(parseOpml(xml)).toEqual([
			{
				title: "A & B &#999999999; &#xD800;",
				url: "https://x.test/f?a=1&b=2",
			},
		]);
	});

	it("exports XML without control characters and round-trips newlines", () => {
		const feeds = [
			{ title: "A\u0001B\nC", url: "https://a.test/feed", category: "IA" },
		];
		const xml = buildOpml(feeds);
		expect(xml.includes("\u0001")).toBe(false);
		expect(parseOpml(xml)).toEqual([
			{ title: "AB\nC", url: "https://a.test/feed", category: "IA" },
		]);
	});
});
