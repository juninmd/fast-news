import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("./lazy", async () => ({
	WordWheel: (
		await vi.importActual<typeof import("./WordWheel")>("./WordWheel")
	).WordWheel,
}));

import { WordsView } from "./WordsView";

afterEach(() => vi.unstubAllGlobals());

it("lists the stories behind the word, even those the feed has not loaded", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json({
				windowHours: 24,
				totalArticles: 3,
				themes: [],
				terms: [
					{
						term: "selic",
						count: 3,
						sources: 2,
						previous: 0,
						growth: 3,
						score: 9,
						hourly: [1, 2],
						articleIds: ["x1"],
						headlines: [
							{ id: "x1", title: "Copom mantém a Selic", source: "Valor" },
						],
					},
				],
			}),
		),
	);
	const onOpen = vi.fn();
	render(<WordsView onSearch={vi.fn()} onOpenArticle={onOpen} />);
	await userEvent.click(
		await screen.findByRole("button", { name: /Copom mantém a Selic/ }),
	);
	expect(onOpen).toHaveBeenCalledWith("x1", "Copom mantém a Selic");
});
