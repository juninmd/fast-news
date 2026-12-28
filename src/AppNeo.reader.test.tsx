import { ToastProvider } from "@juninmd/sonido";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./AppNeo";
// The reader is a lazy chunk: loaded here so a busy machine does not time out.
import "./components/NeoEditorial/ArticleModal";

const ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const article = {
	id: ID,
	title: "Copom mantém juros",
	summary: "Resumo",
	content: "Texto completo da matéria.",
	url: "https://example.com/a1",
	source: "Fonte",
	category: "Economia",
	published_at: "2026-12-01T00:00:00Z",
	image_url: null,
};

/** The credibility answer arrives only when the test sends it. */
let answerCredibility: (r: Response) => void = () => undefined;
const calls: string[] = [];

beforeEach(() => {
	localStorage.clear();
	calls.length = 0;
	window.scrollTo = vi.fn();
	vi.stubGlobal(
		"fetch",
		vi.fn((input: string, init?: RequestInit) => {
			const { pathname } = new URL(String(input), "http://x");
			calls.push(`${init?.method ?? "GET"} ${pathname}`);
			if (pathname.endsWith("/credibility"))
				return new Promise<Response>((resolve) => {
					answerCredibility = resolve;
				});
			if (pathname === `/api/news/${ID}`)
				return Promise.resolve(Response.json(article));
			if (pathname === "/api/news")
				return Promise.resolve(
					Response.json({ data: [article], articles: [article] }),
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

function openApp(url: string) {
	window.history.replaceState({}, "", url);
	render(
		<ToastProvider>
			<App />
		</ToastProvider>,
	);
}
const openCard = async () =>
	userEvent.click(
		(await screen.findAllByRole("button", { name: article.title }))[0]!,
	);

it("opens the text at once and shows the credibility when it arrives", async () => {
	openApp("/?view=feed");
	await openCard();
	expect(await screen.findByText(article.content)).toBeInTheDocument();
	expect(screen.getByText("Analisando a credibilidade…")).toBeInTheDocument();
	await act(async () =>
		answerCredibility(
			Response.json({
				fakeNewsScore: 2,
				credibilityFlags: ["missing_sources", "unknown_flag"],
				reasoning: "Dados do Banco Central.",
			}),
		),
	);
	// Reading the body takes a few more ticks than act() waits for.
	expect(await screen.findByText(/Credibilidade 9\/10/)).toHaveTextContent(
		"Credibilidade 9/10 · sem fontes",
	);
	expect(screen.getByText("Dados do Banco Central.")).toBeInTheDocument();
});

it("keeps the analysis through focus mode", async () => {
	openApp("/?view=feed");
	await openCard();
	await screen.findByText(article.content);
	await act(async () =>
		answerCredibility(Response.json({ fakeNewsScore: 7.4, reasoning: "x" })),
	);
	await screen.findByText(/Credibilidade 4\/10/);
	const focus = screen.getByRole("button", { name: "Modo foco" });
	await userEvent.click(focus);
	expect(screen.getByText(/Credibilidade 4\/10/)).not.toBeVisible();
	await userEvent.click(focus);
	expect(screen.getByText(/Credibilidade 4\/10/)).toBeVisible();
	expect(calls.filter((c) => c.startsWith("POST"))).toHaveLength(1);
});

it("a double Escape closes the article only once", async () => {
	openApp("/?view=feed");
	await openCard();
	await screen.findByRole("dialog");
	const back = vi.spyOn(window.history, "back");
	fireEvent.keyDown(window, { key: "Escape" });
	fireEvent.keyDown(window, { key: "Escape" });
	expect(back).toHaveBeenCalledOnce();
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("says when the analysis fails and lets the reader ask again", async () => {
	openApp("/?view=feed");
	await openCard();
	await screen.findByText(article.content);
	await act(async () => answerCredibility(new Response("{}", { status: 500 })));
	await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
	expect(screen.getByText("Analisando a credibilidade…")).toBeInTheDocument();
	expect(calls.filter((c) => c.startsWith("POST"))).toHaveLength(2);
});

it("closes the article, and not the site, on the browser's Back", async () => {
	openApp("/?view=feed");
	await openCard();
	expect(window.location.search).toBe(`?article=${ID}`);
	await screen.findByRole("dialog");
	act(() => window.history.back());
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(window.location.search).toBe("?view=feed");
	expect(
		screen.getAllByRole("button", { name: article.title })[0],
	).toBeInTheDocument();
});

it("a shared link opens the text without spending an analysis", async () => {
	openApp(`/?id=${ID}`);
	expect(await screen.findByText(article.content)).toBeInTheDocument();
	expect(calls.some((c) => c.startsWith("POST"))).toBe(false);
	await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(window.location.search).toBe("");
});

it("saves from inside the reader", async () => {
	openApp(`/?id=${ID}`);
	const dialog = await screen.findByRole("dialog", { name: article.title });
	const save = dialog.querySelector<HTMLButtonElement>(
		'button[aria-label="Salvar"]',
	);
	await userEvent.click(save!);
	expect(JSON.parse(localStorage.getItem("fn_bookmarks") ?? "[]")).toContain(
		ID,
	);
});
