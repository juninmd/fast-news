/**
 * What the local search indexes. An edition lists ~1.500 stories as headings:
 * indexing every one of them made the search chunk 140 MB, past GitHub's
 * 100 MB file limit, and the gh-pages push started failing (2026-11-24).
 * Editions now contribute only their headline (H1) and the stories under the
 * curated sections; the full text stays on the page itself.
 */
const EDITION =
	/^edicoes\/\d{4}-\d{2}-\d{2}-(manha|meiodia|tarde|noite|especial)\.md$/;
const CURATED_SECTIONS = new Set(["destaques", "o fio do dia"]);

export function searchableMarkdown(src: string, relativePath: string): string {
	if (!EDITION.test(relativePath)) return src;
	const kept: string[] = [];
	let section = "";
	for (const line of src.split("\n")) {
		if (line.startsWith("# ")) kept.push(line);
		else if (line.startsWith("## "))
			section = line.slice(3).trim().toLowerCase();
		else if (line.startsWith("### ") && CURATED_SECTIONS.has(section))
			kept.push(line);
	}
	return kept.join("\n\n");
}
