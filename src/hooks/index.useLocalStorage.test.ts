import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useLocalStorage } from "./index";

describe("useLocalStorage (hooks/index)", () => {
	beforeEach(() => localStorage.clear());

	it("atualizações funcionais em sequência usam o valor mais recente", () => {
		const { result } = renderHook(() => useLocalStorage("counter", 0));
		act(() => {
			result.current[1]((n) => n + 1);
			result.current[1]((n) => n + 1);
		});
		expect(result.current[0]).toBe(2);
		expect(localStorage.getItem("counter")).toBe("2");
	});
});
