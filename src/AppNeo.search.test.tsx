import { ToastProvider } from "@juninmd/sonido";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./AppNeo";
import { SearchScreen } from "./mobile/SearchScreen";

/** Searches answer only when the test says so, to replay them out of order. */
const pending = new Map<string, (r: Response) => void>();
const hit = (title: string) => ({
	id: title,
	title,
	url: "https://example.com",
	source: "Fonte",
	category: "IA",
	published_at: "2026-12-01T00:00:00Z",
});
const answer = (q: string, body: unknown, status = 200) =>
	act(async () => {
		pending.get(q)?.(new Response(JSON.stringify(body), { status }));
	});

beforeEach(() => {
	localStorage.clear();
	pending.clear();
	window.scrollTo = vi.fn();
	vi.stubGlobal(
		"fetch",
		vi.fn((input: string) => {
			const url = new URL(String(input), "http://x");
			if (url.pathname.endsWith("/search"))
				return new Promise<Response>((resolve) =>
					pending.set(url.searchParams.get("q") ?? "", resolve),
				);
			return Promise.resolve(
				Response.json({ data: [], terms: [], themes: [] }),
			);
		}),
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	window.history.replaceState({}, "", "/");
});

function openDesktop() {
	window.history.replaceState({}, "", "/?view=feed");
	render(
		<ToastProvider>
			<App />
		</ToastProvider>,
	);
}
async function searchDesktop(q: string) {
	await userEvent.click(
		screen.getByRole("button", { name: /Buscar por significado/ }),
	);
	await userEvent.type(
		screen.getByRole("textbox", { name: "Buscar notícias" }),
		`${q}{Enter}`,
	);
}

it("desktop: a failed search says so and can be retried", async () => {
	openDesktop();
	await searchDesktop("energia");
	expect(screen.getByText("Buscando “energia”…")).toBeInTheDocument();
	await answer("energia", { error: "x" }, 500);
	expect(screen.getByText(/“energia” não respondeu/)).toBeInTheDocument();
	expect(screen.queryByText(/0 de 0/)).toBeNull();

	await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
	await answer("energia", { results: [hit("Usina nova")] });
	expect(screen.getByText(/1 de 1 resultados/)).toBeInTheDocument();
});

it("desktop: a late answer for an older search is ignored", async () => {
	openDesktop();
	await searchDesktop("primeira");
	await searchDesktop("segunda");
	await answer("segunda", { results: [hit("Resultado certo")] });
	await answer("primeira", { results: [hit("Resultado velho")] });
	expect(screen.getByText("Resultado certo")).toBeInTheDocument();
	expect(screen.queryByText("Resultado velho")).toBeNull();
});

async function searchPhone(q: string) {
	const input = screen.getByRole("searchbox");
	await userEvent.clear(input);
	await userEvent.type(input, `${q}{Enter}`);
}

it("phone: a late answer for an older search is ignored", async () => {
	render(
		<SearchScreen
			onOpen={vi.fn()}
			pendingQuery={null}
			onQueryConsumed={vi.fn()}
		/>,
	);
	await searchPhone("primeira");
	await searchPhone("segunda");
	await answer("segunda", { data: [hit("Resultado certo")] });
	await answer("primeira", { data: [hit("Resultado velho")] });
	expect(screen.getByText("Resultado certo")).toBeInTheDocument();
	expect(screen.queryByText("Resultado velho")).toBeNull();
});

it("phone: searches two-letter topics and explains a single letter", async () => {
	render(
		<SearchScreen
			onOpen={vi.fn()}
			pendingQuery={null}
			onQueryConsumed={vi.fn()}
		/>,
	);
	await searchPhone("a");
	expect(screen.getByRole("status")).toHaveTextContent("pelo menos 2 letras");
	await searchPhone("IA");
	await answer("IA", { data: [hit("IA no Brasil")] });
	expect(screen.getByText("IA no Brasil")).toBeInTheDocument();
});
