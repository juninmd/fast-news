import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReadingHistory } from "../hooks/useReadingHistory";
import { activeFilterCount, DEFAULT_FILTERS } from "./FiltersSheet";
import { TodayScreen } from "./TodayScreen";

function story(id: string, title: string) {
	return {
		id,
		title,
		url: `https://example.com/${id}`,
		source: "Exemplo",
		category: "Tecnologia",
		published_at: new Date().toISOString(),
		image_url: null,
		source_count: 1,
		also_in: [],
	};
}

let feed: ReturnType<typeof story>[] = [];

function route(url: string): unknown {
	if (url.startsWith("/api/news/top")) return { data: [] };
	if (url.startsWith("/api/news?")) return { data: feed, hasMore: false };
	return {};
}

beforeEach(() => {
	localStorage.clear();
	feed = [];
	vi.spyOn(globalThis, "fetch").mockImplementation(
		async (input) => new Response(JSON.stringify(route(String(input)))),
	);
});
afterEach(() => vi.restoreAllMocks());

function ReadMarker({ id }: { id: string }) {
	const { markRead } = useReadingHistory();
	useEffect(() => {
		markRead(id, "test");
	}, [id, markRead]);
	return null;
}

function renderFeed(readId?: string) {
	return render(
		<>
			{readId && <ReadMarker id={readId} />}
			<TodayScreen
				onOpen={vi.fn()}
				onToggleTheme={vi.fn()}
				onSearch={vi.fn()}
			/>
		</>,
	);
}

describe("mobile hide-read filter", () => {
	it("counts hideRead as an active filter", () => {
		expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
		expect(activeFilterCount({ ...DEFAULT_FILTERS, hideRead: true })).toBe(1);
	});

	it("shows the lida badge on read stories but not on unread ones", async () => {
		feed = [
			story("read-b", "Matéria lida sobre tecnologia"),
			story("unread-b", "Matéria nova sobre ciência"),
		];
		renderFeed("read-b");

		const readRow = await screen.findByRole("button", {
			name: /Matéria lida sobre tecnologia/,
		});
		const unreadRow = await screen.findByRole("button", {
			name: /Matéria nova sobre ciência/,
		});

		await waitFor(() =>
			expect(within(readRow).getByText("lida")).toBeInTheDocument(),
		);
		expect(within(unreadRow).queryByText("lida")).toBeNull();
	});

	it("hides read stories and remembers the setting after remount", async () => {
		feed = [
			story("read-c", "Matéria lida para ocultar"),
			story("unread-c", "Matéria nova para mostrar"),
		];
		const { unmount } = renderFeed("read-c");

		await screen.findByRole("button", {
			name: /Matéria lida para ocultar/,
		});

		await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
		await userEvent.click(await screen.findByLabelText("Ocultar já lidas"));

		await waitFor(() =>
			expect(
				screen.queryByRole("button", {
					name: /Matéria lida para ocultar/,
				}),
			).toBeNull(),
		);
		expect(
			screen.getByRole("button", { name: /Matéria nova para mostrar/ }),
		).toBeInTheDocument();
		expect(
			JSON.parse(localStorage.getItem("fn_mobile_filters") ?? "{}"),
		).toMatchObject({ hideRead: true });

		unmount();
		renderFeed("read-c");

		await waitFor(() =>
			expect(
				screen.queryByRole("button", {
					name: /Matéria lida para ocultar/,
				}),
			).toBeNull(),
		);
		expect(
			await screen.findByRole("button", {
				name: /Matéria nova para mostrar/,
			}),
		).toBeInTheDocument();
	});
});
