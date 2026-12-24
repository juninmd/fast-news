export const TEXT_SCALE_STEPS = [85, 100, 115, 130, 145] as const;
export type TextScale = (typeof TEXT_SCALE_STEPS)[number];

export const DEFAULT_TEXT_SCALE: TextScale = 100;
export const MIN_TEXT_SCALE: TextScale = TEXT_SCALE_STEPS[0];
export const MAX_TEXT_SCALE: TextScale =
	TEXT_SCALE_STEPS[TEXT_SCALE_STEPS.length - 1] ?? DEFAULT_TEXT_SCALE;

/** Storage is user-editable: invalid values fall back to 100%, others snap to a step. */
export function parseTextScale(raw: unknown): TextScale {
	if (typeof raw !== "number" && typeof raw !== "string") {
		return DEFAULT_TEXT_SCALE;
	}
	if (typeof raw === "string" && raw.trim() === "") {
		return DEFAULT_TEXT_SCALE;
	}
	const value = Number(raw);
	if (!Number.isFinite(value)) return DEFAULT_TEXT_SCALE;
	let best: TextScale = DEFAULT_TEXT_SCALE;
	for (const step of TEXT_SCALE_STEPS) {
		if (Math.abs(step - value) < Math.abs(best - value)) best = step;
	}
	return best;
}

/** Moves one step up or down, stopping at the first/last size. */
export function stepTextScale(current: number, direction: -1 | 1): TextScale {
	const normalized = parseTextScale(current);
	const index = TEXT_SCALE_STEPS.indexOf(normalized);
	const next = Math.min(
		TEXT_SCALE_STEPS.length - 1,
		Math.max(0, index + direction),
	);
	return TEXT_SCALE_STEPS[next] ?? DEFAULT_TEXT_SCALE;
}
