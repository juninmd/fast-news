import { ToastProvider } from "@juninmd/sonido";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./AppNeo";

vi.mock("./components/NeoEditorial/ArticleModal", () => {
	throw new Error("chunk offline");
});

const story = {
	id: "s1",
	title: "História de teste",
	summary: null,
	category: "IA",
	status: "active",
	impactLevel: "high",
	worldImpact: null,
	financialSignal: null,
	affectedAssets: [],
	firstSeenAt: "2026-12-01T00:00:00Z",
	lastUpdatedAt: "2026-12-01T00:00:00Z",
	articleCount: 1,
};
let detailStatus = 200;

beforeEach(() => {
	localStorage.clear();
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: string) => {
			const url = String(input);
			if (url.includes("/api/stories/s1"))
				return new Response(
					JSON.stringify(
						detailStatus === 200
							? { story, articles: [], edges: [], timeline: [] }
							: { error: "Failed to fetch story" },
					),
					{ status: detailStatus },
				);
			if (url.includes("/api/stories?"))
				return new Response(JSON.stringify({ data: [story] }));
			return new Response(JSON.stringify({ data: [] }));
		}),
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	window.history.replaceState({}, "", "/");
});

const open = (search: string) => {
	window.history.replaceState({}, "", `/${search}`);
	render(
		<ToastProvider>
			<App />
		</ToastProvider>,
	);
};

it("keeps the app on screen when a story detail answers with an error", async () => {
	detailStatus = 500;
	open("?view=stories");
	await userEvent.click(await screen.findByText("História de teste"));
	expect(
		await screen.findByText(/Não foi possível abrir esta história/),
	).toBeInTheDocument();
	expect(screen.getByText("História de teste")).toBeInTheDocument();
});

it("closes the story dialog with Escape", async () => {
	detailStatus = 200;
	open("?view=stories");
	await userEvent.click(await screen.findByText("História de teste"));
	expect(
		await screen.findByRole("dialog", { name: "História de teste" }),
	).toHaveFocus();
	await userEvent.keyboard("{Escape}");
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("keeps the app on screen when the reader chunk cannot be downloaded", async () => {
	open("?view=stories&article=a1");
	expect(await screen.findByText(/O leitor não abriu/)).toBeInTheDocument();
	expect(await screen.findByText("História de teste")).toBeInTheDocument();
});
