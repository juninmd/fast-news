import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTextScale } from "../../hooks/useTextScale";
import { ArticleModal } from "./ArticleModal";

vi.mock("../../hooks/useReadingHistory", () => ({
	useReadingHistory: () => ({ markRead: vi.fn() }),
}));

const article = (id: string, title: string) => ({
	id,
	title,
	summary: "s",
	content: "c",
	url: "https://x.test",
	source: "src",
	category: "Tech",
	published_at: "2026-11-19T10:00:00Z",
});

const noop = vi.fn();

beforeEach(() => {
	localStorage.clear();
	resetTextScale();
});

afterEach(() => vi.unstubAllGlobals());

describe("ArticleModal", () => {
	it("is an accessible dialog with labelled icon buttons", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related") ? { data: [] } : article("a", "Título A"),
			})),
		);
		render(<ArticleModal articleId="a" onClose={noop} />);
		expect(
			await screen.findByRole("dialog", { name: "Título A" }),
		).toHaveAttribute("aria-modal", "true");
		expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Modo foco" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("updates the remaining reading time as the reader scrolls", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related")
						? { data: [] }
						: { ...article("a", "Longa"), word_count: 600 },
			})),
		);
		render(<ArticleModal articleId="a" onClose={noop} />);
		const dialog = await screen.findByRole("dialog", { name: "Longa" });
		expect(dialog).toHaveTextContent("~3 min restantes");
		expect(dialog).toHaveTextContent("~3 min");

		const scroller = dialog.querySelector(".overflow-y-auto") as HTMLElement;
		Object.defineProperty(scroller, "scrollHeight", {
			value: 1000,
			configurable: true,
		});
		Object.defineProperty(scroller, "clientHeight", {
			value: 200,
			configurable: true,
		});
		Object.defineProperty(scroller, "scrollTop", {
			value: 400,
			configurable: true,
		});
		fireEvent.scroll(scroller);
		await waitFor(() =>
			expect(dialog).toHaveTextContent("50% · ~2 min restantes"),
		);
	});

	it("scales the article text, remembers it and stops at the limits", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related") ? { data: [] } : article("a", "Ajustável"),
			})),
		);
		render(<ArticleModal articleId="a" onClose={noop} />);
		const dialog = await screen.findByRole("dialog", { name: "Ajustável" });
		const content = dialog.querySelector(
			"[data-reader-content]",
		) as HTMLElement;
		const smaller = screen.getByRole("button", {
			name: "Diminuir tamanho do texto",
		});
		const bigger = screen.getByRole("button", {
			name: "Aumentar tamanho do texto",
		});

		expect(content.style.fontSize).toBe("0.875rem");
		expect(smaller).toBeEnabled();

		fireEvent.click(bigger);
		expect(content.style.fontSize).toBe("1.00625rem");
		expect(localStorage.getItem("fn_reader_text_scale")).toBe("115");

		fireEvent.click(bigger);
		fireEvent.click(bigger);
		expect(content.style.fontSize).toBe("1.26875rem");
		expect(bigger).toBeDisabled();

		fireEvent.click(smaller);
		expect(content.style.fontSize).toBe("1.1375rem");
	});

	it("keeps keyboard focus inside and never invents a date", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related")
						? { data: [] }
						: { ...article("a", "Sem data"), published_at: null },
			})),
		);
		render(
			<>
				<button type="button">Fora</button>
				<ArticleModal articleId="a" onClose={noop} />
			</>,
		);
		const dialog = await screen.findByRole("dialog", { name: "Sem data" });
		for (let i = 0; i < 8; i++) {
			await userEvent.tab();
			expect(dialog).toContainElement(document.activeElement as HTMLElement);
		}
		await userEvent.tab({ shift: true });
		expect(dialog).toContainElement(document.activeElement as HTMLElement);
		expect(dialog).not.toHaveTextContent(/19(69|70)/);
	});

	it.each([
		[
			"offline",
			() => Promise.reject(new TypeError("Failed to fetch")),
			/Verifique a conexão/,
		],
		[
			"404",
			async () => new Response("{}", { status: 404 }),
			/Artigo não encontrado/,
		],
	])("tells a %s failure for what it is", async (_name, answer, message) => {
		vi.stubGlobal("fetch", vi.fn(answer));
		render(<ArticleModal articleId="a" onClose={noop} />);
		expect(await screen.findByText(message)).toBeInTheDocument();
	});

	it("aborts the previous article's requests when the reader switches", async () => {
		const signals: AbortSignal[] = [];
		vi.stubGlobal(
			"fetch",
			vi.fn((_url: string, init?: RequestInit) => {
				if (init?.signal) signals.push(init.signal);
				return new Promise(noop);
			}),
		);
		const { rerender } = render(<ArticleModal articleId="a" onClose={noop} />);
		await act(async () => undefined);
		expect(signals).toHaveLength(2);
		rerender(<ArticleModal articleId="b" onClose={noop} />);
		await waitFor(() =>
			expect(signals.slice(0, 2).every((s) => s.aborted)).toBe(true),
		);
		expect(signals.slice(2).every((s) => !s.aborted)).toBe(true);
	});
});
