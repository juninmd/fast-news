import { Telegraf, Telegram } from "telegraf";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	getDigest: vi.fn(),
	searchArticles: vi.fn(),
	listActiveStories: vi.fn(),
	generateGlobalPulse: vi.fn(),
	getActiveOpportunities: vi.fn(),
	getAllTrackedTopics: vi.fn(),
	analyzeTopicWithRAG: vi.fn(),
}));
vi.mock("./digestData.js", () => ({ getDigest: mocks.getDigest }));
vi.mock("./articleSearch.js", () => ({ searchArticles: mocks.searchArticles }));
vi.mock("./correlation.js", () => ({
	listActiveStories: mocks.listActiveStories,
}));
vi.mock("./intelligence.js", () => ({
	generateGlobalPulse: mocks.generateGlobalPulse,
}));
vi.mock("./financial.js", () => ({
	getActiveOpportunities: mocks.getActiveOpportunities,
}));
vi.mock("./analysis.js", () => ({
	getAllTrackedTopics: mocks.getAllTrackedTopics,
	analyzeTopicWithRAG: mocks.analyzeTopicWithRAG,
}));

import { articleLink, registerCommands } from "./telegramCommands.js";

interface Sent {
	method?: string;
	text: string;
	parse_mode?: string;
}

/** Real Telegraf bot whose only fake part is the HTTP call to Telegram. */
function setup(refuse: (m: Sent) => boolean = () => false) {
	const sent: Sent[] = [];
	const bot = new Telegraf("1:token");
	bot.botInfo = {
		id: 1,
		is_bot: true,
		first_name: "Fast News",
		username: "fastnews_bot",
	} as never;
	vi.spyOn(Telegram.prototype, "callApi").mockImplementation((async (
		method: string,
		payload: Sent,
	) => {
		if (refuse(payload)) throw new Error("400: can't parse entities");
		sent.push({ ...payload, method });
		return {};
	}) as never);
	registerCommands(bot);
	const say = (text: string) =>
		bot.handleUpdate({
			update_id: 1,
			message: {
				message_id: 1,
				date: 1,
				chat: { id: 9, type: "private" },
				from: { id: 9, is_bot: false, first_name: "A" },
				text,
				entities: text.startsWith("/")
					? [
							{
								type: "bot_command",
								offset: 0,
								length: text.split(" ")[0]?.length ?? 0,
							},
						]
					: undefined,
			},
		} as never);
	return { say, sent, bot };
}

const last = (sent: Sent[]) => sent[sent.length - 1];

beforeEach(() => {
	vi.restoreAllMocks();
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	mocks.getDigest.mockResolvedValue([
		{
			title: "Juros <sobem> & dólar cai",
			source: "Valor & Cia",
			sourceCount: 3,
			url: "https://ex.com/a?x=1&y=2",
		},
	]);
	mocks.listActiveStories.mockResolvedValue([
		{ title: "Reforma", articleCount: 4, category: "Política" },
	]);
	mocks.getAllTrackedTopics.mockResolvedValue([
		{ name: "Startups & VC", keywords: [], currentSummary: "" },
	]);
	mocks.getActiveOpportunities.mockResolvedValue([]);
	mocks.generateGlobalPulse.mockResolvedValue("*Panorama*");
	mocks.searchArticles.mockResolvedValue({ mode: "keyword", items: [] });
});

describe("telegram menu", () => {
	it.each([
		["🌌 Neo-Pulse", "Panorama"],
		["📰 Top Notícias", "TOP NOTÍCIAS"],
		["🔗 Histórias", "HISTÓRIAS EM ANDAMENTO"],
		["📊 Tópicos", "TÓPICOS MONITORADOS"],
		["💰 Financeiro", "Nenhuma oportunidade"],
		["❓ Ajuda", "O QUE VOCÊ PODE PEDIR"],
	])("answers the button %s", async (label, expected) => {
		const { say, sent } = setup();
		await say(label);
		expect(last(sent)?.text).toContain(expected);
	});

	it("offers in the keyboard only labels that it answers", async () => {
		const { say, sent } = setup();
		await say("/start");
		const markup = (
			last(sent) as unknown as {
				reply_markup: { keyboard: { text: string }[][] };
			}
		).reply_markup;
		for (const { text } of markup.keyboard.flat()) {
			const before = sent.length;
			await say(text);
			expect(sent.length, text).toBeGreaterThan(before);
		}
	});
});

describe("telegram commands", () => {
	it("keeps the bot running and tells the reader when a command fails", async () => {
		mocks.getDigest.mockRejectedValueOnce(new Error("db down"));
		const { say, sent } = setup();
		await expect(say("/news")).resolves.toBeUndefined();
		expect(last(sent)?.text).toContain("Tente de novo");
		await say("/news");
		expect(last(sent)?.text).toContain("TOP NOTÍCIAS");
	});

	it("tells only who tapped when a card's button fails", async () => {
		const { bot, sent } = setup();
		bot.action("fb:like", () => {
			throw new Error("db down");
		});
		await bot.handleUpdate({
			update_id: 2,
			callback_query: {
				id: "q",
				chat_instance: "c",
				from: { id: 9, is_bot: false, first_name: "A" },
				message: {
					message_id: 1,
					date: 1,
					chat: { id: -100, type: "channel" },
				},
				data: "fb:like",
			},
		} as never);
		expect(sent.map((m) => m.method)).toEqual(["answerCallbackQuery"]);
	});

	it("splits a pulse longer than one Telegram message", async () => {
		mocks.generateGlobalPulse.mockResolvedValue("a".repeat(5000));
		const { say, sent } = setup((m) => (m.text?.length ?? 0) > 4096);
		await say("/pulse");
		expect(sent.slice(1).map((m) => m.text.length)).toEqual([4000, 1000]);
	});

	it("escapes titles, sources and links in /news", async () => {
		const { say, sent } = setup();
		await say("/news");
		expect(last(sent)?.text).toContain("Juros &lt;sobem&gt; &amp; dólar cai");
		expect(last(sent)?.text).toContain("Valor &amp; Cia e mais 2");
		expect(last(sent)?.text).toContain('href="https://ex.com/a?x=1&amp;y=2"');
	});

	it("searches what /ask asked, with the characters Markdown used to break on", async () => {
		mocks.searchArticles.mockResolvedValue({
			mode: "keyword",
			items: [
				{ title: "GPT_5 *chega*", source: "The_Verge", url: "https://v.com/1" },
			],
		});
		const { say, sent } = setup();
		await say("/ask o que é GPT_5 <novo>?");
		expect(mocks.searchArticles).toHaveBeenCalledWith("o que é GPT_5 <novo>?", {
			limit: 5,
			daysBack: 7,
		});
		expect(last(sent)?.parse_mode).toBe("HTML");
		expect(last(sent)?.text).toContain("GPT_5 &lt;novo&gt;?");
		expect(last(sent)?.text).toContain(
			'<a href="https://v.com/1">GPT_5 *chega*</a> — <i>The_Verge</i>',
		);
	});

	it.each([
		["/ask", "Use: /ask"],
		[`/ask ${"a".repeat(301)}`, "muito longa"],
	])("explains the limit instead of searching (%#)", async (text, expected) => {
		const { say, sent } = setup();
		await say(text);
		expect(mocks.searchArticles).not.toHaveBeenCalled();
		expect(last(sent)?.text).toContain(expected);
	});

	it("sends the pulse as plain text when Telegram refuses its Markdown", async () => {
		mocks.generateGlobalPulse.mockResolvedValue("*Panorama com erro");
		const { say, sent } = setup((m) => m.parse_mode === "Markdown");
		await say("/pulse");
		expect(last(sent)).toMatchObject({ text: "*Panorama com erro" });
		expect(last(sent)?.parse_mode).toBeUndefined();
	});
});

describe("articleLink", () => {
	it("drops links that are not http(s)", () => {
		expect(articleLink("javascript:alert(1)", "ler")).toBe("ler");
	});
});
