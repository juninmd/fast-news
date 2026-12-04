export interface SourceInfo {
	name: string;
	category: string;
	company: string;
}

export const SOURCES: SourceInfo[] = [
	{ name: "GitHub Blog", category: "Big Techs", company: "GitHub" },
	{ name: "OpenAI Blog", category: "AI Frontier", company: "OpenAI" },
	{ name: "Steam News", category: "Gaming", company: "Steam" },
];

/** Applies get_sources filters; matching is case-insensitive and omitted filters match everything. */
export function filterSources(
	list: SourceInfo[],
	filters: { category?: string; company?: string },
): SourceInfo[] {
	const category = filters.category?.toLowerCase();
	const company = filters.company?.toLowerCase();
	return list.filter(
		(s) =>
			(!category || s.category.toLowerCase() === category) &&
			(!company || s.company.toLowerCase() === company),
	);
}
