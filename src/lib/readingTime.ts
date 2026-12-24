export const WORDS_PER_MINUTE = 200;

export function countWords(text?: string | null): number {
	const trimmed = text?.trim();
	if (!trimmed) return 0;
	return trimmed.split(/\s+/u).length;
}

/** Estimated minutes to read, using the source word count when available. */
export function readingMinutes(input: {
	wordCount?: number | null;
	text?: string | null;
}): number {
	const words =
		input.wordCount && input.wordCount > 0
			? input.wordCount
			: countWords(input.text);
	return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** Minutes left at a scroll percentage; 0 once the reader reached the end. */
export function remainingMinutes(
	totalMinutes: number,
	progressPercent: number,
): number {
	const p = Math.min(100, Math.max(0, progressPercent));
	if (p >= 100) return 0;
	return Math.max(1, Math.ceil(totalMinutes * (1 - p / 100)));
}

export function remainingLabel(
	totalMinutes: number,
	progressPercent: number,
): string {
	const left = remainingMinutes(totalMinutes, progressPercent);
	if (left === 0) return "leitura concluída";
	return left === 1 ? "~1 min restante" : `~${left} min restantes`;
}
