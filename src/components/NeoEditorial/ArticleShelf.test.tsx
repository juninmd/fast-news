import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ArticleShelf } from "./ArticleShelf";

const row = (id: string) => ({
	id,
	title: `Matéria ${id}`,
	url: `https://example.com/${id}`,
	source: "Fonte",
	category: "IA",
	published_at: "2026-12-01T00:00:00Z",
});

afterEach(() => vi.unstubAllGlobals());

it("shows a saved article that is not in the loaded feed", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (u: string) =>
			Response.json(row(String(u).split("/").pop() ?? "")),
		),
	);
	const open = vi.fn();
	render(<ArticleShelf ids={["old"]} loaded={[]} onSummarize={open} />);
	await userEvent.click(
		await screen.findByRole("button", { name: "Matéria old" }),
	);
	expect(open).toHaveBeenCalledWith("old", "Matéria old");
});

it("tells a removed article apart from a failed request, and retries the latter", async () => {
	let down = true;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (u: string) => {
			if (String(u).endsWith("gone"))
				return new Response("{}", { status: 404 });
			return down
				? new Response("{}", { status: 500 })
				: Response.json(row("flaky"));
		}),
	);
	render(
		<ArticleShelf ids={["gone", "flaky"]} loaded={[]} onSummarize={vi.fn()} />,
	);
	expect(await screen.findByText("1 matéria saiu do acervo.")).toBeVisible();
	expect(await screen.findByText("1 matéria não carregou.")).toBeVisible();
	down = false;
	await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
	expect(await screen.findByText("Matéria flaky")).toBeVisible();
	expect(screen.queryByText("1 matéria não carregou.")).toBeNull();
});

it("does not request everything at once for a long list", async () => {
	const fetchMock = vi.fn(async (u: string) =>
		Response.json(row(String(u).split("/").pop() ?? "")),
	);
	vi.stubGlobal("fetch", fetchMock);
	const ids = Array.from({ length: 60 }, (_, i) => `n${i}`);
	render(<ArticleShelf ids={ids} loaded={[]} onSummarize={vi.fn()} />);
	await userEvent.click(
		await screen.findByRole("button", { name: "Mostrar mais" }),
	);
	expect(await screen.findByText("Matéria n40")).toBeVisible();
	expect(fetchMock).toHaveBeenCalledTimes(48);
});
