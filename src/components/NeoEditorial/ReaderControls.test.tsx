import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
	resetReaderControls,
	useReaderControls,
} from "../../hooks/useReaderControls";
import { DEFAULT_SEARCH_FILTERS } from "../../lib/searchFilters";
import { NewsCard } from "./NewsCard";
import { SearchFilters } from "./SearchFilters";

const card = {
	id: "a1",
	title: "Energia solar cresce no Brasil",
	url: "https://example.com/a1",
	source: "G1",
	category: "Tech",
	publishedAt: new Date().toISOString(),
};

describe("reader controls on the card", () => {
	beforeEach(() => {
		localStorage.clear();
		resetReaderControls();
	});

	it("highlights the searched term in the title", () => {
		render(<NewsCard {...card} highlight="energia" />);
		expect(screen.getByText("Energia").tagName).toBe("MARK");
	});

	it("saves for later and mutes the source from the card menu", () => {
		const { result } = renderHook();
		render(<NewsCard {...card} />);

		fireEvent.click(screen.getByTitle("Ler depois"));
		expect(result.current.controls.readLater).toEqual(["a1"]);

		fireEvent.click(screen.getByLabelText("Mais ações do leitor"));
		fireEvent.click(screen.getByText("Silenciar G1"));
		expect(result.current.controls.mutedSources).toEqual(["G1"]);
	});
});

describe("SearchFilters", () => {
	it("offers only sources present in the results and reports the choice", () => {
		const changes: unknown[] = [];
		render(
			<SearchFilters
				items={[
					{ source: "G1", category: "Tech" },
					{ source: "UOL", category: "Tech" },
				]}
				value={DEFAULT_SEARCH_FILTERS}
				onChange={(v) => changes.push(v)}
			/>,
		);
		expect(screen.getByRole("option", { name: "UOL (1)" })).toBeTruthy();
		fireEvent.change(screen.getByLabelText("Filtrar por fonte"), {
			target: { value: "UOL" },
		});
		expect(changes).toEqual([{ ...DEFAULT_SEARCH_FILTERS, source: "UOL" }]);
	});
});

function renderHook() {
	const ref: { current: ReturnType<typeof useReaderControls> } = {
		current: undefined as never,
	};
	function Probe() {
		ref.current = useReaderControls();
		return null;
	}
	act(() => {
		render(<Probe />);
	});
	return { result: ref };
}
