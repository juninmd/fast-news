import type { Context, Telegraf } from "telegraf";
import { esc, safeUrl } from "../editions/escape.js";
import { clipWords } from "../editions/text.js";
import { analyzeTopicWithRAG, getAllTrackedTopics } from "./analysis.js";
import { searchArticles } from "./articleSearch.js";
import { listActiveStories } from "./correlation.js";
import { getDigest } from "./digestData.js";
import { getActiveOpportunities } from "./financial.js";
import { generateGlobalPulse } from "./intelligence.js";
import {
	FAST_NEWS_URL,
	IMPACT_EMOJI,
	SEPARATOR,
	SIGNAL_EMOJI,
} from "./telegram_format.js";

type Handler = (ctx: Context) => Promise<unknown>;

const NO_PREVIEW = { link_preview_options: { is_disabled: true } };
const MAX_QUESTION = 300;
const FAILED = "❌ Não consegui responder agora. Tente de novo em instantes.";

const MENU = {
	pulse: "🌌 Neo-Pulse",
	news: "📰 Top Notícias",
	stories: "🔗 Histórias",
	topics: "📊 Tópicos",
	financial: "💰 Financeiro",
	help: "❓ Ajuda",
} as const;

const KEYBOARD = {
	keyboard: [
		[{ text: MENU.pulse }, { text: MENU.news }],
		[{ text: MENU.stories }, { text: MENU.topics }],
		[{ text: MENU.financial }, { text: MENU.help }],
	],
	resize_keyboard: true,
};

/** Text after the command: "/ask preço do dólar" -> "preço do dólar". */
function argument(ctx: Context): string {
	const text = (ctx.message as { text?: string } | undefined)?.text ?? "";
	return text.split(/\s+/).slice(1).join(" ").trim();
}

/** Link to an article, or just its title when the feed sent an unusable URL. */
export function articleLink(url: string, label: string): string {
	const href = safeUrl(url);
	return href ? `<a href="${esc(href)}">${esc(label)}</a>` : esc(label);
}

const start: Handler = (ctx) =>
	ctx.replyWithHTML(
		`🌌 <b>NEO-EDITORIAL INTEL</b>\n${SEPARATOR}\nO futuro do jornalismo financeiro está aqui.\n\nExplore o pulso do mercado através dos botões abaixo.\n\n<i>Sempre à frente do mercado.</i>`,
		{ reply_markup: KEYBOARD },
	);

const help: Handler = (ctx) =>
	ctx.replyWithHTML(
		`❓ <b>O QUE VOCÊ PODE PEDIR</b>\n${SEPARATOR}\n/news: as notícias mais importantes do dia\n/ask <i>pergunta</i>: busca nas notícias da semana\n/stories: histórias em andamento\n/topics: tópicos monitorados\n/analysis <i>tópico</i>: análise de um tópico\n/financial: sinais de mercado\n/pulse: panorama do dia`,
		{ reply_markup: KEYBOARD },
	);

const pulse: Handler = async (ctx) => {
	await ctx.reply("🌌 Gerando Neo-Pulse Global...");
	await sendLongMessage(ctx, await generateGlobalPulse(), "Markdown");
};

const news: Handler = async (ctx) => {
	const items = (await getDigest("daily")).slice(0, 8);
	const text = items
		.map(
			(a, i) =>
				`${i + 1}. <b>${esc(clipWords(a.title, 110))}</b>\n   📰 ${esc(a.source)}${a.sourceCount > 1 ? ` e mais ${a.sourceCount - 1}` : ""} — ${articleLink(a.url, "ler")}`,
		)
		.join("\n\n");
	await ctx.replyWithHTML(
		`📰 <b>TOP NOTÍCIAS</b>\n${SEPARATOR}\n${text || "Sem notícias recentes."}\n${SEPARATOR}`,
		NO_PREVIEW,
	);
};

const stories: Handler = async (ctx) => {
	const list = await listActiveStories(8);
	if (!list.length) return ctx.reply("📭 Nenhuma história ativa.");
	const text = list
		.map(
			(s) =>
				`${IMPACT_EMOJI[s.impactLevel] ?? "📊"}${s.financialSignal ? ` ${SIGNAL_EMOJI[s.financialSignal]}` : ""} <b>${esc(s.title)}</b>\n   ${s.articleCount} artigos · ${esc(s.category)}`,
		)
		.join("\n\n");
	return ctx.replyWithHTML(
		`🔗 <b>HISTÓRIAS EM ANDAMENTO</b>\n${SEPARATOR}\n${text}\n${SEPARATOR}\n<a href="${FAST_NEWS_URL}/?view=stories">Ver todas no site</a>`,
		NO_PREVIEW,
	);
};

const topics: Handler = async (ctx) => {
	const list = (await getAllTrackedTopics())
		.map((t) => `• <b>${esc(t.name)}</b>`)
		.join("\n");
	await ctx.replyWithHTML(
		`📊 <b>TÓPICOS MONITORADOS</b>\n${SEPARATOR}\n${list || "Nenhum tópico monitorado."}\n${SEPARATOR}`,
	);
};

const financial: Handler = async (ctx) => {
	const opps = (await getActiveOpportunities()) as Array<{
		asset: string;
		direction: string;
		reasoning: string;
	}>;
	if (!opps.length)
		return ctx.reply("📉 Nenhuma oportunidade ativa no momento.");
	const text = opps
		.slice(0, 6)
		.map(
			(o) =>
				`${o.direction === "buy" ? "📈" : o.direction === "sell" ? "📉" : "👀"} <b>${esc(o.asset)}</b>\n${esc(clipWords(o.reasoning, 120))}`,
		)
		.join("\n\n");
	return ctx.replyWithHTML(
		`💰 <b>OPORTUNIDADES FINANCEIRAS</b>\n${SEPARATOR}\n${text}\n${SEPARATOR}`,
	);
};

const analysis: Handler = async (ctx) => {
	const wanted = argument(ctx).toLowerCase();
	const list = await getAllTrackedTopics();
	const topic = wanted
		? list.find((t) => t.name.toLowerCase().includes(wanted))
		: list[0];
	if (!topic) return ctx.reply("❌ Tópico não encontrado.");
	await ctx.reply("⏳ Analisando...");
	return sendLongMessage(ctx, await analyzeTopicWithRAG(topic), "HTML");
};

const ask: Handler = async (ctx) => {
	const question = argument(ctx);
	if (!question) return ctx.reply("❓ Use: /ask [pergunta]");
	if (question.length > MAX_QUESTION)
		return ctx.reply(
			`Pergunta muito longa. Use até ${MAX_QUESTION} caracteres.`,
		);
	// Falls back to keywords when the embedding model is out, instead of silence.
	const { items } = await searchArticles(question, { limit: 5, daysBack: 7 });
	const text = items
		.map(
			(a) =>
				`• ${articleLink(a.url, clipWords(a.title, 110))} — <i>${esc(a.source)}</i>`,
		)
		.join("\n");
	return ctx.replyWithHTML(
		`🔍 <b>Resultados para:</b> <i>${esc(question)}</i>\n\n${text || "Nenhum resultado."}`,
		NO_PREVIEW,
	);
};

/** The model writes the markup: one unpaired "*" makes Telegram refuse it. */
async function sendLongMessage(
	ctx: Context,
	text: string,
	parse_mode: "HTML" | "Markdown",
): Promise<void> {
	const chunks = text.match(/[\s\S]{1,4000}/g) ?? [];
	for (const chunk of chunks)
		await ctx.reply(chunk, { parse_mode }).catch(() => ctx.reply(chunk));
}

const COMMANDS = {
	pulse,
	news,
	stories,
	topics,
	financial,
	analysis,
	ask,
	help,
} satisfies Record<string, Handler>;

/** Slash commands plus the menu buttons, which send their own label as text. */
export function registerCommands(bot: Telegraf): void {
	bot.start(start);
	for (const [name, handler] of Object.entries(COMMANDS))
		bot.command(name, handler);
	for (const [name, label] of Object.entries(MENU))
		bot.hears(label, COMMANDS[name as keyof typeof MENU]);
	// Without this, Telegraf rethrows and the polling loop ends: one failed
	// command silenced the bot for everyone until the next restart.
	bot.catch(async (err, ctx) => {
		console.error(
			`[Telegram] ${ctx.updateType} failed:`,
			(err as Error).message,
		);
		// Telegraf stops waiting after 90 s, but the answer still arrives.
		if ((err as Error).name === "TimeoutError") return;
		// A button under a card may live in a channel: only who tapped is told.
		const told = ctx.callbackQuery
			? ctx.answerCbQuery(FAILED)
			: ctx.reply(FAILED);
		await told.catch(() => undefined);
	});
}
