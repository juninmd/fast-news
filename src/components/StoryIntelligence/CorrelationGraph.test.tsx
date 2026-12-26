import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ArticleNode } from "../../hooks/useStories";
import { ALL_CATEGORIES, CATEGORIES } from "../../lib/categories";
import { CorrelationGraph } from "./CorrelationGraph";
import { GRAPH_GROUPS, groupOf, OTHER_GROUP } from "./graphGroups";
import { type Positions, RESTING_SPEED, stepLayout } from "./graphLayout";

const node = (id: string, category: string): ArticleNode => ({
	id,
	title: `Matéria ${id}`,
	source: "Agência Teste",
	category,
	publishedAt: new Date().toISOString(),
	url: `https://example.com/${id}`,
	sentiment: 0,
});

describe("graphGroups", () => {
	it("every editoria the reader can pick has a color of its own family", () => {
		const grey = CATEGORIES.filter(
			(c) => c.key !== ALL_CATEGORIES && groupOf(c.key) === OTHER_GROUP,
		);
		expect(grey).toEqual([]);
	});

	it("no category sits in two groups", () => {
		const all = GRAPH_GROUPS.flatMap((g) => g.categories);
		expect(new Set(all).size).toBe(all.length);
	});
});

describe("stepLayout", () => {
	it("comes to rest, so the animation can stop", () => {
		const positions: Positions = new Map(
			Array.from({ length: 40 }, (_, i) => [
				String(i),
				{ x: (i * 97) % 800, y: (i * 53) % 500, vx: 0, vy: 0 },
			]),
		);
		const edges = [
			{ source: "0", target: "1", similarity: 0.9, relationType: "similar" },
		];
		let steps = 0;
		while (stepLayout(positions, edges, 800, 500) > RESTING_SPEED) steps++;
		expect(steps).toBeLessThan(900);
		for (const p of positions.values()) {
			expect(p.x).toBeGreaterThanOrEqual(20);
			expect(p.x).toBeLessThanOrEqual(780);
		}
	});
});

describe("CorrelationGraph", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe = vi.fn();
				disconnect = vi.fn();
			},
		);
		vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
		// Always mid-canvas: with one node, its place is known.
		vi.spyOn(Math, "random").mockReturnValue(0.5);
		vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(400);
	});
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("the legend lists only the groups on screen, with their totals", () => {
		render(
			<CorrelationGraph
				nodes={[node("a", "Negócios"), node("b", "Economia"), node("c", "x")]}
				edges={[]}
				stories={[]}
			/>,
		);
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
			"Economia e negócios2",
			"Outras1",
		]);
	});

	it("a legend button highlights its group and a second press clears it", () => {
		render(
			<CorrelationGraph nodes={[node("a", "Mundo")]} edges={[]} stories={[]} />,
		);
		const button = screen.getByRole("button", { name: /Mundo/ });
		fireEvent.click(button);
		expect(button.getAttribute("aria-pressed")).toBe("true");
		fireEvent.click(button);
		expect(button.getAttribute("aria-pressed")).toBe("false");
	});

	it("on touch the first tap names the article and the second opens it", () => {
		const open = vi.fn();
		render(
			<CorrelationGraph
				nodes={[node("a", "Mundo")]}
				edges={[]}
				stories={[]}
				onNodeClick={open}
			/>,
		);
		const canvas = screen.getByRole("img");
		const at = { clientX: 200, clientY: 200 };
		const tap = () => {
			fireEvent.pointerDown(canvas, { ...at, pointerType: "touch" });
			fireEvent.click(canvas, at);
		};
		tap();
		expect(screen.getByText("Matéria a")).toBeTruthy();
		expect(open).not.toHaveBeenCalled();
		tap();
		expect(open).toHaveBeenCalledOnce();
	});
});
