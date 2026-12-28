import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { StoryRow } from "./StoryRow";
import { fromApi } from "./types";

const article = {
	id: "a1",
	title: "Título",
	url: "https://example.com/a1",
	source: "Exemplo",
	category: "Mundo",
};

it("an article without a date shows no age", () => {
	render(<StoryRow article={fromApi(article)} onOpen={vi.fn()} />);
	expect(screen.getByText("Mundo · Exemplo")).toBeInTheDocument();
});
