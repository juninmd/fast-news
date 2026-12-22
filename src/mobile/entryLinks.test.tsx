import { ToastProvider } from "@juninmd/sonido";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { UpdateToast } from "../components/UpdateToast";
import { SW_UPDATE_EVENT } from "../registerSW";
import MobileApp from "./MobileApp";

const article = {
	id: "a1",
	title: "Matéria do link",
	summary: null,
	content: "Texto da matéria.",
	url: "https://example.com/a1",
	source: "Exemplo",
	category: "IA",
	published_at: "2026-12-01T00:00:00Z",
	image_url: null,
};

beforeEach(() => {
	localStorage.clear();
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = String(input);
		if (url.endsWith("/api/news/a1")) return Response.json(article);
		if (url.startsWith("/api/news?")) return Response.json({ data: [article] });
		return Response.json({ data: [] });
	});
});
afterEach(() => {
	vi.restoreAllMocks();
	window.history.replaceState(null, "", "/");
});

const openAt = (url: string) => {
	window.history.replaceState(null, "", url);
	return render(
		<ToastProvider>
			<UpdateToast />
			<MobileApp />
		</ToastProvider>,
	);
};

it.each(["/?article=a1", "/?id=a1"])("opens the article of %s", async (url) => {
	openAt(url);
	expect(
		await screen.findByRole("dialog", { name: "Matéria do link" }),
	).toBeInTheDocument();
});

it("the browser back closes the reader and keeps the app", async () => {
	openAt("/");
	await userEvent.click(
		await screen.findByRole("button", { name: /Matéria do link/ }),
	);
	expect(window.location.search).toBe("?article=a1");
	act(() => window.history.back());
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(window.location.search).toBe("");
	expect(screen.getByRole("button", { name: /Matéria do link/ })).toBeVisible();
});

it("a PWA shortcut opens its tab", async () => {
	openAt("/?view=bookmarks");
	expect(await screen.findByRole("heading", { name: "Salvos" })).toBeVisible();
});

it("text shared to the app is searched", async () => {
	openAt("/?share_title=energia%20solar");
	await waitFor(() =>
		expect(globalThis.fetch).toHaveBeenCalledWith(
			"/api/news/search?q=energia%20solar",
		),
	);
});

it("offers a waiting app version on the phone", async () => {
	openAt("/");
	const applyUpdate = vi.fn();
	act(() => {
		window.dispatchEvent(
			new CustomEvent(SW_UPDATE_EVENT, { detail: { applyUpdate } }),
		);
	});
	await userEvent.click(
		await screen.findByRole("button", { name: "Atualizar" }),
	);
	expect(applyUpdate).toHaveBeenCalled();
});
