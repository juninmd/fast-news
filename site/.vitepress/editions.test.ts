import { describe, expect, it } from "vitest";
import { compareDesc, editionLabel, editionPager, isEdition } from "./editions";

const DAYS = [
	"2026-12-22-noite",
	"2026-12-23-manha",
	"2026-12-23-meiodia",
	"2026-12-23-tarde",
	"2026-12-23-noite",
	"2026-12-24-manha",
];
const NEWEST_FIRST = [...DAYS].sort(compareDesc);

describe("editionPager", () => {
	it("goes back in time on the left and forward on the right", () => {
		expect(editionPager("2026-12-23-tarde", NEWEST_FIRST)).toEqual({
			prev: { text: "23/12 · Meio-dia", link: "/edicoes/2026-12-23-meiodia" },
			next: { text: "23/12 · Noite", link: "/edicoes/2026-12-23-noite" },
		});
	});

	it("crosses the day", () => {
		expect(editionPager("2026-12-23-noite", NEWEST_FIRST)?.next).toEqual({
			text: "24/12 · Manhã",
			link: "/edicoes/2026-12-24-manha",
		});
	});

	it("has no link past the first and the last edition", () => {
		expect(editionPager("2026-12-22-noite", NEWEST_FIRST)?.prev).toBe(false);
		expect(editionPager("2026-12-24-manha", NEWEST_FIRST)?.next).toBe(false);
	});

	it("leaves pages that are not editions alone", () => {
		expect(editionPager("arquivo", NEWEST_FIRST)).toBeNull();
	});
});

it("orders the day by moment, not by name, and labels it", () => {
	expect(NEWEST_FIRST).toEqual([...DAYS].reverse());
	expect(editionLabel("2026-12-23-manha")).toBe("23/12 · Manhã");
	expect(isEdition("README.md")).toBe(false);
	expect(isEdition("2026-12-23-manha.md")).toBe(true);
});
