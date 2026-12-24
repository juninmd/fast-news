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

	it("reads the article aloud and stops when pressed again", async () => {
		const speak = vi.fn();
		const cancel = vi.fn();
		class Utterance {
			text: string;
			lang = "";
			onend: (() => void) | null = null;
			onerror: (() => void) | null = null;
			constructor(text: string) {
				this.text = text;
			}
		}
		vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
		vi.stubGlobal("speechSynthesis", { speak, cancel });
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related")
						? { data: [] }
						: { ...article("a", "Ouvível"), content: "Corpo da matéria." },
			})),
		);

		render(<ArticleModal articleId="a" onClose={noop} />);
		fireEvent.click(
			await screen.findByRole("button", { name: "Ouvir matéria" }),
		);

		expect(speak).toHaveBeenCalledTimes(1);
		const utterance = speak.mock.calls[0]?.[0] as Utterance;
		expect(utterance.text).toBe("Ouvível. Corpo da matéria.");
		expect(utterance.lang).toBe("pt-BR");

		const stop = screen.getByRole("button", { name: "Parar leitura" });
		expect(stop).toHaveAttribute("aria-pressed", "true");
		fireEvent.click(stop);
		expect(cancel).toHaveBeenCalled();
		expect(
			screen.getByRole("button", { name: "Ouvir matéria" }),
		).toBeInTheDocument();
	});

	it("finds text in the article, navigates matches and closes without closing the reader", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => ({
				ok: true,
				json: async () =>
					url.endsWith("/related")
						? { data: [] }
						: {
								...article("a", "Busca interna"),
								content:
									"Energía solar cresce. ENERGIA eólica avança. energia limpa.",
							},
			})),
		);
		render(<ArticleModal articleId="a" onClose={noop} />);
		const dialog = await screen.findByRole("dialog", { name: "Busca interna" });

		await userEvent.click(
			screen.getByRole("button", { name: "Buscar no texto" }),
		);
		const input = screen.getByRole("textbox", { name: "Buscar no texto" });
		expect(input).toHaveFocus();

		await userEvent.type(input, "energia");
		expect(screen.getByText("1 de 3")).toBeInTheDocument();
		const marks = dialog.querySelectorAll("mark");
		expect(marks).toHaveLength(3);
		expect(marks[0]).toHaveAttribute("data-match-index", "0");
		expect(marks[0]).toHaveTextContent("Energía");
		expect(marks[0]).toHaveClass("bg-accent-primary");

		await userEvent.click(
			screen.getByRole("button", { name: "Próxima ocorrência" }),
		);
		expect(screen.getByText("2 de 3")).toBeInTheDocument();
		expect(dialog.querySelector('mark[data-match-index="1"]')).toHaveClass(
			"bg-accent-primary",
		);

		await userEvent.click(
			screen.getByRole("button", { name: "Ocorrência anterior" }),
		);
		expect(screen.getByText("1 de 3")).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("button", { name: "Ocorrência anterior" }),
		);
		expect(screen.getByText("3 de 3")).toBeInTheDocument();

		await userEvent.type(input, "xyz");
		expect(screen.getByText("Nenhum resultado")).toBeInTheDocument();
		expect(dialog.querySelectorAll("mark")).toHaveLength(0);
		expect(
			screen.getByRole("button", { name: "Próxima ocorrência" }),
		).toBeDisabled();

		await userEvent.keyboard("{Escape}");
		expect(
			screen.queryByRole("textbox", { name: "Buscar no texto" }),
		).toBeNull();
		expect(
			screen.getByRole("dialog", { name: "Busca interna" }),
		).toBeInTheDocument();

		fireEvent.keyDown(window, { key: "f", ctrlKey: true });
		expect(
			screen.getByRole("textbox", { name: "Buscar no texto" }),
		).toBeInTheDocument();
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
