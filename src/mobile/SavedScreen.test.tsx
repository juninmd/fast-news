import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Answers of /api/news/:id; an id that is not here answers normally. */
const status = new Map<string, number>();
const requests: string[] = [];

beforeEach(() => {
	vi.resetModules();
	status.clear();
	requests.length = 0;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			const id = url.split("/").pop() ?? "";
			requests.push(id);
			return new Response(
				JSON.stringify({
					id,
					title: `Matéria ${id}`,
					url: "https://example.com",
					source: "Fonte",
					category: "IA",
					published_at: "2026-12-01T00:00:00Z",
				}),
				{ status: status.get(id) ?? 200 },
			);
		}),
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	localStorage.clear();
});

/** The saved list is read from storage when the module loads. */
async function openSaved(ids: string[]) {
	localStorage.setItem("fn_bookmarks", JSON.stringify(ids));
	const { SavedScreen } = await import("./SavedScreen");
	render(<SavedScreen onOpen={vi.fn()} />);
}
const rows = () => screen.queryAllByText(/^Matéria /).length;

it("reaches every saved story, however many there are", async () => {
	const ids = Array.from({ length: 60 }, (_, i) => `n${i}`);
	await openSaved(ids);
	await waitFor(() => expect(rows()).toBe(24));
	await userEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
	await waitFor(() => expect(rows()).toBe(48));
	await userEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
	await waitFor(() => expect(rows()).toBe(60));
	expect(screen.queryByRole("button", { name: "Mostrar mais" })).toBeNull();
	// Each story is asked for once: showing more does not reload the list.
	expect(requests).toHaveLength(60);
});

it("says which stories did not load and tries them again", async () => {
	status.set("b", 500);
	status.set("c", 404);
	await openSaved(["a", "b", "c"]);
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"1 matéria não carregou.",
	);
	expect(screen.getByText("1 matéria salva saiu do acervo.")).toBeVisible();
	expect(rows()).toBe(1);
	status.delete("b");
	await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
	expect(await screen.findByText("Matéria b")).toBeVisible();
	expect(screen.queryByRole("alert")).toBeNull();
});
