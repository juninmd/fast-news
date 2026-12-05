import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "./useTheme";

describe("useTheme com storage bloqueado", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		document.documentElement.classList.remove("dark");
	});

	it("aplica o tema escuro mesmo quando localStorage lança erro", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new DOMException("blocked", "SecurityError");
		});
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("blocked", "SecurityError");
		});
		const { result } = renderHook(() => useTheme());
		expect(result.current.theme).toBe("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);
	});

	it("lê o tema salvo quando o storage funciona", () => {
		localStorage.setItem("theme", "light");
		const { result } = renderHook(() => useTheme());
		expect(result.current.theme).toBe("light");
		localStorage.clear();
	});
});
