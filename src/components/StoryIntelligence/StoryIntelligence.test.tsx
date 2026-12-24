import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { StoryNode } from "../../hooks/useStories";
import { IntelligencePanel } from "./IntelligencePanel";
import { StoryCard } from "./StoryCard";
import { StoryDetailModal } from "./StoryDetailModal";

const story = (over: Partial<StoryNode> = {}): StoryNode => ({
	id: "s1",
	title: "Copom sobe a Selic",
	summary: null,
	category: "Economia",
	status: "active",
	impactLevel: "high",
	worldImpact: null,
	financialSignal: "bearish",
	affectedAssets: ["IBOV"],
	firstSeenAt: "2026-12-01T00:00:00Z",
	lastUpdatedAt: "2026-12-01T00:00:00Z",
	articleCount: 1,
	...over,
});
const CODES = /medium|high|low|critical|neutral|bullish|bearish|_/;

describe("StoryCard", () => {
	it("speaks Portuguese and opens from the keyboard", async () => {
		const onClick = vi.fn();
		render(<StoryCard story={story()} onClick={onClick} />);
		const card = screen.getByRole("article");
		expect(card).toHaveTextContent("Impacto alto");
		expect(card).toHaveTextContent("↓ Baixa");
		expect(card).toHaveTextContent("1 artigo");
		expect(card.textContent).not.toMatch(CODES);
		expect(
			screen.getByRole("heading", { name: "Copom sobe a Selic" }),
		).toBeInTheDocument();
		screen.getByRole("button", { name: "Copom sobe a Selic" }).focus();
		await userEvent.keyboard("{Enter}");
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("does not invent a neutral signal for a story without one", () => {
		render(<StoryCard story={story({ financialSignal: null })} />);
		expect(screen.getByRole("article")).not.toHaveTextContent("Neutro");
	});
});

describe("StoryDetailModal", () => {
	it("names each kind of event", () => {
		render(
			<StoryDetailModal
				onClose={vi.fn()}
				detail={{
					story: story(),
					articles: [],
					edges: [],
					timeline: ["new_development", "impact_update", "made_up_code"].map(
						(eventType, i) => ({
							id: String(i),
							eventType,
							headline: "Manchete",
							whatChanged: null,
							occurredAt: "2026-12-01T00:00:00Z",
							articleId: null,
						}),
					),
				}}
			/>,
		);
		expect(screen.getAllByText("Novidade")).toHaveLength(2);
		expect(screen.getByText("Impacto")).toBeInTheDocument();
		expect(screen.getByRole("dialog").textContent).not.toMatch(CODES);
	});
});

describe("IntelligencePanel", () => {
	it("tells loading, failing and having nothing apart", () => {
		const { rerender } = render(<IntelligencePanel stories={[]} loading />);
		expect(screen.getByRole("status")).toHaveTextContent("Lendo as histórias");
		rerender(<IntelligencePanel stories={[]} error={new Error("500")} />);
		expect(screen.getByText("As histórias não carregaram")).toBeVisible();
		rerender(<IntelligencePanel stories={[]} />);
		expect(screen.getByText("Nenhum sinal forte agora")).toBeVisible();
	});

	it("opens a story from the keyboard", async () => {
		const onStoryClick = vi.fn();
		render(
			<IntelligencePanel stories={[story()]} onStoryClick={onStoryClick} />,
		);
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(onStoryClick).toHaveBeenCalledWith(story());
	});
});
