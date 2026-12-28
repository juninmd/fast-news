import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NewsCard } from "./NewsCard";

const sendToTelegram = vi.hoisted(() => vi.fn());
const toggle = vi.hoisted(() => vi.fn());
// Mirrors the real store: NewsCard is memoized, so it re-renders on a store
// notification, not on a parent re-render with the same props.
const bookmarked = vi.hoisted(() => ({
	ids: new Set<string>(),
	version: 0,
	listeners: new Set<() => void>(),
}));

vi.mock("../../services/telegramService", () => ({
	sendArticleToTelegram: sendToTelegram,
}));
vi.mock("../../hooks/useBookmarks", async () => {
	const { useSyncExternalStore } = await import("react");
	return {
		useBookmarks: () => {
			useSyncExternalStore(
				(listener) => {
					bookmarked.listeners.add(listener);
					return () => bookmarked.listeners.delete(listener);
				},
				() => bookmarked.version,
			);
			return {
				toggle,
				isBookmarked: (id: string) => bookmarked.ids.has(id),
			};
		},
	};
});
vi.mock("../../hooks/useReadingHistory", () => ({
	useReadingHistory: () => ({ wasRead: (id: string) => id === "read-1" }),
}));

const base = {
	id: "a1",
	title: "Título da notícia",
	url: "https://example.com/a1",
	source: "Fonte Um",
	category: "IA",
	publishedAt: new Date().toISOString(),
};

beforeEach(() => {
	localStorage.clear();
	bookmarked.ids.clear();
	sendToTelegram.mockReset();
	toggle.mockReset();
});

describe("NewsCard", () => {
	it("opens the article when the title is clicked", async () => {
		const onSummarize = vi.fn();
		render(<NewsCard {...base} onSummarize={onSummarize} />);
		await userEvent.click(screen.getByRole("button", { name: base.title }));
		expect(onSummarize).toHaveBeenCalledWith("a1");
	});

	it("shows the estimated reading time from the source word count", () => {
		const { rerender } = render(<NewsCard {...base} wordCount={720} />);
		expect(screen.getByText("4 min de leitura")).toBeInTheDocument();
		rerender(<NewsCard {...base} />);
		expect(screen.getByText("1 min de leitura")).toBeInTheDocument();
	});

	it("shows no age, and no loose separator, without a date", () => {
		const { container, rerender } = render(<NewsCard {...base} />);
		expect(container).toHaveTextContent("IA·Fonte Um·1min");
		rerender(<NewsCard {...base} publishedAt={null} />);
		expect(container).toHaveTextContent(/IA·Fonte Um(?!·)/);
		expect(container).not.toHaveTextContent("1min");
	});

	it("links out safely to the original report", () => {
		render(<NewsCard {...base} />);
		const link = screen.getByRole("link", { name: "Ler reportagem" });
		expect(link).toHaveAttribute("href", base.url);
		expect(link).toHaveAttribute("target", "_blank");
		expect(link.getAttribute("rel")).toContain("noopener");
	});

	it("toggles a like, persists it, and a second click clears it", async () => {
		render(<NewsCard {...base} />);
		const like = screen.getByRole("button", { name: "Curtir" });
		await userEvent.click(like);
		expect(like).toHaveAttribute("aria-pressed", "true");
		expect(
			JSON.parse(localStorage.getItem("newsai_reactions") ?? "{}"),
		).toEqual({ a1: "like" });
		await userEvent.click(like);
		expect(like).toHaveAttribute("aria-pressed", "false");
		expect(
			JSON.parse(localStorage.getItem("newsai_reactions") ?? "{}"),
		).toEqual({});
	});

	it("restores a stored reaction on mount", () => {
		localStorage.setItem("newsai_reactions", JSON.stringify({ a1: "dislike" }));
		render(<NewsCard {...base} />);
		expect(screen.getByRole("button", { name: "Não curtir" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
	});

	it("survives corrupted reaction storage", () => {
		localStorage.setItem("newsai_reactions", "{not json");
		render(<NewsCard {...base} />);
		expect(screen.getByRole("button", { name: "Curtir" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("saves and labels the bookmark state", async () => {
		const { rerender } = render(<NewsCard {...base} />);
		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
		expect(toggle).toHaveBeenCalledWith("a1");
		act(() => {
			bookmarked.ids.add("a1");
			bookmarked.version++;
			for (const listener of bookmarked.listeners) listener();
		});
		rerender(<NewsCard {...base} />);
		expect(
			screen.getByRole("button", { name: "Remover dos salvos" }),
		).toBeInTheDocument();
	});

	it("shows feedback after sending to Telegram, success and failure", async () => {
		sendToTelegram.mockResolvedValueOnce({});
		const { unmount } = render(<NewsCard {...base} />);
		await userEvent.click(
			screen.getByRole("button", { name: "Enviar para Telegram" }),
		);
		expect(await screen.findByText("Enviado")).toBeInTheDocument();
		expect(sendToTelegram).toHaveBeenCalledWith("a1");
		unmount();

		sendToTelegram.mockRejectedValueOnce(new Error("boom"));
		render(<NewsCard {...base} />);
		await userEvent.click(
			screen.getByRole("button", { name: "Enviar para Telegram" }),
		);
		expect(await screen.findByText("Falha")).toBeInTheDocument();
	});

	it("copies the link to the clipboard", async () => {
		const user = userEvent.setup();
		render(<NewsCard {...base} />);
		await user.click(screen.getByRole("button", { name: "Copiar link" }));
		await waitFor(async () =>
			expect(await navigator.clipboard.readText()).toBe(base.url),
		);
	});

	it("marks read articles and shows the excerpt only on wide variants", () => {
		const { rerender } = render(
			<NewsCard {...base} id="read-1" excerpt="Resumo visível" />,
		);
		expect(screen.getByLabelText("Lida")).toBeInTheDocument();
		expect(screen.queryByText("Resumo visível")).not.toBeInTheDocument();
		rerender(
			<NewsCard
				{...base}
				id="read-1"
				excerpt="Resumo visível"
				variant="featured"
			/>,
		);
		expect(screen.getByText("Resumo visível")).toBeInTheDocument();
	});

	it.each([
		[30 * 60_000, "30min"],
		[5 * 3_600_000, "5h"],
		[3 * 86_400_000, "3d"],
	])("formats age %i ms as %s", (ago, label) => {
		render(
			<NewsCard
				{...base}
				publishedAt={new Date(Date.now() - ago).toISOString()}
			/>,
		);
		expect(screen.getByText(label)).toBeInTheDocument();
	});
});
