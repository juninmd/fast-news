import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatDate, formatDateRelative, timeAgoShort } from "./format";

const NOW = new Date("2026-06-15T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("formatDate", () => {
	it("returns empty for missing input", () => {
		expect(formatDate(null)).toBe("");
		expect(formatDate(undefined)).toBe("");
	});

	it.each([
		[10_000, "Agora"],
		[5 * MIN, "5m atrás"],
		[3 * HOUR, "3h atrás"],
		[2 * DAY, "2d atrás"],
	])("buckets %i ms as %s", (ms, label) => {
		expect(formatDate(ago(ms))).toBe(label);
	});

	it("falls back to a pt-BR date after a week, adding the year past 365 days", () => {
		expect(formatDate(ago(10 * DAY))).toMatch(/^\d{2}\/\d{2}$/);
		expect(formatDate(ago(400 * DAY))).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
	});
});

describe("formatDateRelative", () => {
	it("picks the largest whole unit", () => {
		expect(formatDateRelative(ago(30 * MIN))).toEqual({
			value: 30,
			unit: "minuto",
		});
		expect(formatDateRelative(ago(5 * HOUR))).toEqual({
			value: 5,
			unit: "hora",
		});
		expect(formatDateRelative(ago(3 * DAY))).toEqual({ value: 3, unit: "dia" });
	});
});

describe("timeAgoShort", () => {
	it("never shows less than 1min and handles future dates as a date", () => {
		expect(timeAgoShort(ago(1_000))).toBe("1min");
		expect(timeAgoShort(new Date(NOW.getTime() + DAY))).toMatch(
			/\d{2}\/\d{2}\/\d{4}/,
		);
	});

	it("shows nothing for an undated article instead of 1969", () => {
		expect(timeAgoShort(null)).toBe("");
		expect(timeAgoShort("not a date")).toBe("");
	});

	it("switches units at the hour, day and week boundaries", () => {
		expect(timeAgoShort(ago(59 * MIN))).toBe("59min");
		expect(timeAgoShort(ago(HOUR))).toBe("1h");
		expect(timeAgoShort(ago(DAY))).toBe("1d");
		expect(timeAgoShort(ago(7 * DAY))).toMatch(/\d{2}\/\d{2}\/\d{4}/);
	});
});
