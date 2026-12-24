import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CATEGORIES } from "../../lib/categories";
import { CategoryTabs } from "./CategoryTabs";
import { EmptyState } from "./EmptyState";

describe("CategoryTabs", () => {
	it("exposes every category as a tab and reports the selection", async () => {
		const onCategoryChange = vi.fn();
		render(
			<CategoryTabs
				activeCategory="Todas"
				onCategoryChange={onCategoryChange}
			/>,
		);
		expect(screen.getAllByRole("tab")).toHaveLength(CATEGORIES.length);
		expect(screen.getByRole("tab", { name: "Todas" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await userEvent.click(screen.getByRole("tab", { name: "Games" }));
		expect(onCategoryChange).toHaveBeenCalledWith("Gaming");
	});
});

describe("EmptyState", () => {
	it("renders title, text and action under an h2", () => {
		render(
			<EmptyState
				title="Nada por aqui"
				text="Tente outro filtro"
				action={<button type="button">Limpar</button>}
			/>,
		);
		expect(
			screen.getByRole("heading", { level: 2, name: "Nada por aqui" }),
		).toBeInTheDocument();
		expect(screen.getByText("Tente outro filtro")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Limpar" })).toBeInTheDocument();
	});
});
