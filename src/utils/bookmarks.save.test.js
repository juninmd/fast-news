import { afterEach, describe, expect, it, vi } from "vitest";
import { saveBookmarks } from "./bookmarks";

describe("saveBookmarks", () => {
	afterEach(() => vi.restoreAllMocks());

	it("não lança quando o armazenamento está cheio ou bloqueado", () => {
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("quota", "QuotaExceededError");
		});
		expect(() => saveBookmarks([{ id: "a" }])).not.toThrow();
	});

	it("grava a lista como JSON quando há espaço", () => {
		localStorage.clear();
		saveBookmarks([{ id: "a" }]);
		expect(localStorage.getItem("newsai_bookmarks")).toBe('[{"id":"a"}]');
	});
});
