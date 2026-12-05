import { beforeEach, describe, expect, it } from "vitest";
import { getReactions } from "./NewsCard";

const KEY = "newsai_reactions";

describe("getReactions", () => {
	beforeEach(() => localStorage.clear());

	it("devolve as reações salvas", () => {
		localStorage.setItem(KEY, JSON.stringify({ a1: "like" }));
		expect(getReactions()).toEqual({ a1: "like" });
	});

	it.each([
		"null",
		"[]",
		"42",
		'"x"',
	])("valor salvo %s não é mapa de reações e volta como {}", (raw) => {
		localStorage.setItem(KEY, raw);
		expect(getReactions()).toEqual({});
	});
});
