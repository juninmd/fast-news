import { expect, it, vi } from "vitest";
import { THEME_TAXONOMY } from "../../backend/src/services/themeClassification";
import { ALL_CATEGORIES, CATEGORIES } from "./categories";

// Only the list matters here; the model client needs the server's environment.
vi.mock("../../backend/src/services/llmWithFallback", () => ({
	generateWithFallback: vi.fn(),
}));

it("offers every theme the backend classifies, except the catch-all", () => {
	expect(CATEGORIES.map((c) => c.key).sort()).toEqual(
		[ALL_CATEGORIES, ...THEME_TAXONOMY.filter((t) => t !== "Geral")].sort(),
	);
});
