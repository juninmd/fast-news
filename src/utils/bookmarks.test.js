import { beforeEach, describe, expect, it } from "vitest";
import { getBookmarks } from "./bookmarks";

const KEY = "newsai_bookmarks";

describe("getBookmarks", () => {
	beforeEach(() => localStorage.clear());

	it("devolve a lista salva", () => {
		localStorage.setItem(KEY, JSON.stringify([{ id: "a" }]));
		expect(getBookmarks()).toEqual([{ id: "a" }]);
	});

	it.each([
		"{}",
		'"texto"',
		"42",
		"null",
	])("valor salvo %s que não é lista volta como lista vazia", (raw) => {
		localStorage.setItem(KEY, raw);
		expect(Array.isArray(getBookmarks())).toBe(true);
		expect(getBookmarks()).toEqual([]);
	});
});
