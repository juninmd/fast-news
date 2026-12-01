import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TopNewsArticle } from "../../hooks/useTopNews";
import { TopNewsSection } from "./TopNewsSection";

const state = vi.hoisted(() => ({
	value: { articles: [] as unknown[], loading: false },
}));
vi.mock("../../hooks/useTopNews", () => ({ useTopNews: () => state.value }));

const article = (id: string, extra: Partial<TopNewsArticle> = {}) =>
	({
		id,
		title: `Título ${id}`,
		summary: `Resumo ${id}`,
		url: `https://example.com/${id}`,
		source: `Fonte ${id}`,
		category: "IA",
		company: null,
		published_at: new Date().toISOString(),
		image_url: null,
		importance_score: 1,
		fake_news_score: null,
		political_bias: null,
		is_militant: false,
		sourceCount: 1,
		...extra,
	}) as TopNewsArticle;

describe("TopNewsSection", () => {
	it("renders nothing when loaded with no articles", () => {
		state.value = { articles: [], loading: false };
		const { container } = render(<TopNewsSection onArticleClick={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it("keeps the heading and a skeleton while loading", () => {
		state.value = { articles: [], loading: true };
		render(<TopNewsSection onArticleClick={vi.fn()} />);
		expect(
			screen.getByRole("heading", { name: "Em alta agora" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("article")).not.toBeInTheDocument();
	});

	it("shows the lead with coverage and opens it on click", async () => {
		const onArticleClick = vi.fn();
		state.value = {
			articles: [
				article("1", {
					sourceCount: 3,
					articleCount: 5,
					sources: [
						{
							id: "x",
							source: "Fonte 1",
							title: "Própria",
							url: "u0",
							publishedAt: "",
						},
						{
							id: "y",
							source: "Outra",
							title: "Cobertura B",
							url: "https://b.test",
							publishedAt: "",
						},
					],
				}),
				article("2"),
			],
			loading: false,
		};
		render(<TopNewsSection onArticleClick={onArticleClick} />);
		expect(screen.getByText("3 fontes")).toBeInTheDocument();
		expect(screen.getByText("5 reportagens")).toBeInTheDocument();
		// the lead's own outlet is not repeated in the "also covered by" list
		expect(screen.queryByText("Própria")).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Cobertura B/ })).toHaveAttribute(
			"href",
			"https://b.test",
		);
		await userEvent.click(screen.getByRole("heading", { name: "Título 1" }));
		expect(onArticleClick).toHaveBeenCalledWith("1");
	});

	it("lists at most six ranked tiles after the lead", async () => {
		const onArticleClick = vi.fn();
		state.value = {
			articles: Array.from({ length: 9 }, (_, i) => article(String(i + 1))),
			loading: false,
		};
		render(<TopNewsSection onArticleClick={onArticleClick} />);
		expect(screen.getByText("02")).toBeInTheDocument();
		expect(screen.getByText("07")).toBeInTheDocument();
		expect(screen.queryByText("08")).not.toBeInTheDocument();
		await userEvent.click(screen.getByText("Título 3"));
		expect(onArticleClick).toHaveBeenCalledWith("3");
	});
});
