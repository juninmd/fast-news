import { expect, it, vi } from "vitest";
import { FEED_SOURCES } from "./sources.js";
import { CATEGORY_EMOJI } from "./telegram_format.js";
import { THEME_TAXONOMY } from "./themeClassification.js";

vi.mock("../database/client.js", () => ({ query: vi.fn() }));
vi.mock("../config/env.js", () => ({ config: { ai: {} } }));
vi.mock("./llmWithFallback.js", () => ({ generateWithFallback: vi.fn() }));

it("every editoria has its own emoji in the Telegram card", () => {
	// "Geral" and fact checks keep the plain newspaper.
	const plain = new Set(["Geral", "fact_check"]);
	const used = new Set<string>([
		...THEME_TAXONOMY,
		...FEED_SOURCES.map((feed) => feed.category),
	]);
	const missing = [...used].filter((c) => !plain.has(c) && !CATEGORY_EMOJI[c]);
	expect(missing).toEqual([]);
});
