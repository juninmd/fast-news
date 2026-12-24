import { ToastProvider } from "@juninmd/sonido";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./AppNeo";

const fetchMock = vi.fn(async (input: string) =>
	String(input).startsWith("/api/topics")
		? Response.json({ data: [{ id: "t1", name: "Open Source" }] })
		: Response.json({ data: [], results: [] }),
);

/** Query of the newest feed request. */
function lastFeed(): URLSearchParams {
	const urls = fetchMock.mock.calls
		.map(([u]) => String(u))
		.filter((u) => u.startsWith("/api/news?"));
	return new URLSearchParams(urls.at(-1)?.split("?")[1]);
}

beforeEach(async () => {
	localStorage.clear();
	fetchMock.mockClear();
	vi.stubGlobal("fetch", fetchMock);
	window.scrollTo = vi.fn();
	window.history.replaceState({}, "", "/?view=feed");
	render(
		<ToastProvider>
			<App />
		</ToastProvider>,
	);
	await userEvent.click(
		screen.getAllByRole("button", { name: "Filtros" })[0] as HTMLElement,
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	window.history.replaceState({}, "", "/");
});

const drawer = () =>
	within(screen.getByRole("complementary", { name: "Filtros do feed" }));

it("clearing the filters also clears company and category", async () => {
	const company = drawer().getByLabelText("Empresa");
	await userEvent.selectOptions(company, "Google");
	await userEvent.selectOptions(drawer().getByLabelText("Categoria"), "IA");
	await waitFor(() => expect(lastFeed().get("company")).toBe("Google"));
	expect(lastFeed().get("category")).toBe("AI Frontier");

	await userEvent.click(drawer().getByRole("button", { name: "Limpar" }));
	expect(company).toHaveValue("");
	await waitFor(() => expect(lastFeed().get("company")).toBeNull());
	expect(lastFeed().get("category")).toBeNull();
});

it("the category tabs keep working after the drawer's category was used", async () => {
	const category = drawer().getByLabelText("Categoria");
	await userEvent.selectOptions(category, "Mundo");
	await userEvent.selectOptions(category, "");
	await userEvent.click(screen.getByRole("tab", { name: "IA" }));
	await waitFor(() => expect(lastFeed().get("category")).toBe("AI Frontier"));
	expect(category).toHaveValue("AI Frontier");
});

it("a monitored topic runs a search", async () => {
	await userEvent.click(
		await drawer().findByRole("button", { name: "#Open Source" }),
	);
	expect(fetchMock).toHaveBeenCalledWith(
		expect.stringContaining("/api/rag/search?q=Open%20Source"),
	);
});
