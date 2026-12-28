import { query } from "../database/client.js";

export interface OpmlFeed {
	title: string;
	url: string;
	category?: string;
}
const XML_ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&apos;",
	// Literal tab/newline/CR inside an attribute are normalised to spaces by
	// XML parsers; character references survive the round-trip.
	"\t": "&#9;",
	"\n": "&#10;",
	"\r": "&#13;",
};

function escapeXml(s: string): string {
	return (
		s
			// Feed titles are third-party text: control characters and lone
			// surrogates are not representable in XML 1.0 and would make the whole
			// export unparseable by other readers.
			// biome-ignore lint/suspicious/noControlCharactersInRegex: stripping them is the point
			.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
			.replace(
				/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
				"",
			)
			.replace(/[&<>"'\t\n\r]/g, (c) => XML_ESCAPES[c] ?? c)
	);
}

const XML_UNESCAPES: Record<string, string> = {
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	amp: "&",
};

function unescapeXml(s: string): string {
	// Single pass, so "&amp;lt;" stays the literal text "&lt;". An out-of-range
	// or surrogate code point in an uploaded OPML is left as written instead of
	// throwing RangeError and failing the whole import.
	return s.replace(
		/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|(lt|gt|quot|apos|amp));/g,
		(
			match,
			dec: string | undefined,
			hex: string | undefined,
			name: string | undefined,
		) => {
			if (name) return XML_UNESCAPES[name] ?? match;
			const code = dec ? Number(dec) : Number.parseInt(hex ?? "", 16);
			const valid =
				code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
			return valid ? String.fromCodePoint(code) : match;
		},
	);
}

/** OPML 2.0, one <outline> folder per category — what every feed reader imports. */
export function buildOpml(
	feeds: OpmlFeed[],
	title = "Fast News — fontes",
	now: Date = new Date(),
): string {
	const byCategory = new Map<string, OpmlFeed[]>();
	for (const f of feeds) {
		const key = f.category?.trim() || "Geral";
		byCategory.set(key, [...(byCategory.get(key) ?? []), f]);
	}
	const body = [...byCategory.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([category, items]) => {
			const inner = items
				.map(
					(f) =>
						`      <outline type="rss" text="${escapeXml(f.title)}" title="${escapeXml(f.title)}" xmlUrl="${escapeXml(f.url)}"/>`,
				)
				.join("\n");
			return `    <outline text="${escapeXml(category)}" title="${escapeXml(category)}">\n${inner}\n    </outline>`;
		})
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>${escapeXml(title)}</title>
    <dateCreated>${now.toUTCString()}</dateCreated>
  </head>
  <body>
${body}
  </body>
</opml>
`;
}

function attr(tag: string, name: string): string | undefined {
	const m = tag.match(
		new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"),
	);
	const v = m?.[2] ?? m?.[3];
	return v === undefined ? undefined : unescapeXml(v);
}

/**
 * Reads feeds from any OPML: nested folders become the category of the feeds
 * inside them. Regex-based on purpose — OPML is flat and attribute-only, and
 * it avoids an XML dependency (and XXE surface) for untrusted uploads.
 */
export function parseOpml(xml: string): OpmlFeed[] {
	const feeds: OpmlFeed[] = [];
	const seen = new Set<string>();
	const folders: Array<string | undefined> = [];
	const tagRe = /<outline\b([^>]*?)(\/?)>|<\/outline\s*>/gi;
	for (const m of xml.matchAll(tagRe)) {
		if (m[0].startsWith("</")) {
			folders.pop();
			continue;
		}
		const attrs = m[1] ?? "";
		const selfClosing = m[2] === "/";
		const xmlUrl = attr(attrs, "xmlUrl");
		const label = attr(attrs, "title") ?? attr(attrs, "text");
		if (xmlUrl) {
			let valid = false;
			try {
				const u = new URL(xmlUrl);
				valid = u.protocol === "http:" || u.protocol === "https:";
			} catch {
				valid = false;
			}
			if (valid && !seen.has(xmlUrl)) {
				seen.add(xmlUrl);
				const category = [...folders].reverse().find(Boolean);
				feeds.push({
					title: (label ?? new URL(xmlUrl).hostname).trim(),
					url: xmlUrl,
					...(category ? { category } : {}),
				});
			}
			if (!selfClosing) folders.push(undefined);
		} else if (!selfClosing) {
			folders.push(label?.trim() || undefined);
		}
	}
	return feeds;
}

export const MAX_IMPORT_FEEDS = 500;

export async function importFeeds(
	feeds: OpmlFeed[],
	defaultCategory = "Geral",
): Promise<{ added: number; skipped: number }> {
	let added = 0;
	const limited = feeds.slice(0, MAX_IMPORT_FEEDS);
	for (const f of limited) {
		const category = (f.category ?? defaultCategory).slice(0, 50);
		const name = f.title.slice(0, 100);
		const res = await query(
			`INSERT INTO source_feeds (name, url, category, company, is_active)
			 VALUES ($1, $2, $3, $4, true)
			 ON CONFLICT (url) DO NOTHING`,
			[name, f.url, category, name.slice(0, 50)],
		);
		added += res.rowCount ?? 0;
	}
	return { added, skipped: feeds.length - added };
}
