/** Slug of an edition: date and moment of the day. */
const EDITION =
	/^(\d{4}-\d{2}-\d{2})-(manha|meiodia|tarde|noite|especial)(?:\.md)?$/;

export const KIND_LABEL: Record<string, string> = {
	manha: "Manhã",
	meiodia: "Meio-dia",
	tarde: "Tarde",
	noite: "Noite",
	especial: "Especial",
};

const KIND_ORDER = Object.keys(KIND_LABEL);

export function isEdition(file: string): boolean {
	return EDITION.test(file);
}

/** Newest first: by day, then by the moment of the day. */
export function compareDesc(a: string, b: string): number {
	const [, dayA, kindA] = a.match(EDITION) ?? [];
	const [, dayB, kindB] = b.match(EDITION) ?? [];
	if (!dayA || !dayB || !kindA || !kindB) return b.localeCompare(a);
	return (
		dayB.localeCompare(dayA) ||
		KIND_ORDER.indexOf(kindB) - KIND_ORDER.indexOf(kindA)
	);
}

/** "2026-12-23-tarde" -> "23/12 · Tarde". */
export function editionLabel(slug: string): string {
	const [, day, kind] = slug.match(EDITION) ?? [];
	if (!day || !kind) return slug;
	return `${day.slice(8, 10)}/${day.slice(5, 7)} · ${KIND_LABEL[kind]}`;
}

export type PagerLink = { text: string; link: string } | false;

/**
 * Links at the end of an edition. VitePress derives them from the sidebar,
 * which is newest first, so "Edição anterior" led to the newer one.
 */
export function editionPager(
	slug: string,
	newestFirst: string[],
): { prev: PagerLink; next: PagerLink } | null {
	const i = newestFirst.indexOf(slug);
	if (i < 0) return null;
	const to = (other: string | undefined): PagerLink =>
		other !== undefined && {
			text: editionLabel(other),
			link: `/edicoes/${other}`,
		};
	return { prev: to(newestFirst[i + 1]), next: to(newestFirst[i - 1]) };
}
