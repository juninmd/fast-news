import { createHash, timingSafeEqual } from "node:crypto";
import { Context, Telegraf } from "telegraf";
import { config } from "../config/env.js";
import { query } from "../database/client.js";
import {
	getArticleEmbedding,
	updateUserPreference,
} from "../database/vectorStore.js";
import { getFastModel } from "./aiProvider.js";
import { fetchFullArticle } from "./fullArticle.js";
import { escapeHtml, SEPARATOR } from "./telegram_format.js";
import { generateArticleBlurb } from "./telegram_logic.js";
import { articleLink, registerCommands } from "./telegramCommands.js";
import { withFloodRetry } from "./telegramFlood.js";

const FALLBACK_SUMMARY_MAX_LEN = 200;
let bot: Telegraf | null = null;

export function getBot(): Telegraf {
	if (!config.telegramBotToken)
		throw new Error("TELEGRAM_BOT_TOKEN is not configured");
	if (!bot) {
		bot = new Telegraf(config.telegramBotToken);
		withFloodRetry(bot.telegram);
		setupCommands(bot);
	}
	return bot;
}

function setupCommands(bot: Telegraf): void {
	registerCommands(bot);
	bot.action(/^fb:(like|dislike|block):([0-9a-f-]{36})$/i, async (ctx) => {
		const match = (ctx.callbackQuery as { data?: string }).data?.match(
			/^fb:(like|dislike|block):(.+)$/i,
		);
		if (!match) return;
		const action = match[1];
		const articleId = match[2];

		if (action === "block") {
			const userId = ctx.from?.id ? String(ctx.from.id) : null;
			if (!userId) {
				await ctx.answerCbQuery("Erro: Usuário não identificado.");
				return;
			}
			const articleRes = await query<{ source: string }>(
				"SELECT source FROM news_articles WHERE id = $1",
				[articleId],
			);
			const source = articleRes.rows[0]?.source;
			if (source) {
				await query(
					"INSERT INTO telegram_user_blocklist (user_id, source) VALUES ($1, $2) ON CONFLICT DO NOTHING",
					[userId, source],
				).catch(console.error);
				await ctx.answerCbQuery(`Portal "${source}" bloqueado.`);
			} else {
				await ctx.answerCbQuery("Erro: Fonte não encontrada.");
			}
			return;
		}

		await saveFeedback(ctx, articleId, action as "like" | "dislike");
		await ctx.answerCbQuery(
			action === "like" ? "Preferência registrada." : "Dislike registrado.",
		);

		// Fetch updated counts for the keyboard
		const countRes = await query<{ likes: string; dislikes: string }>(
			`SELECT 
				COUNT(*) FILTER (WHERE reaction = 'like') AS likes, 
				COUNT(*) FILTER (WHERE reaction = 'dislike') AS dislikes 
			 FROM telegram_article_feedback 
			 WHERE article_id = $1`,
			[articleId],
		);
		const likes = countRes.rows[0]?.likes || "0";
		const dislikes = countRes.rows[0]?.dislikes || "0";

		// Update reply markup dynamically
		const oldKeyboard =
			(ctx.callbackQuery as any).message?.reply_markup?.inline_keyboard || [];
		const newKeyboard = [
			[
				{ text: `👍 [Like] (${likes})`, callback_data: `fb:like:${articleId}` },
				{
					text: `👎 [Dislike] (${dislikes})`,
					callback_data: `fb:dislike:${articleId}`,
				},
			],
			...oldKeyboard.slice(1),
		];

		await ctx
			.editMessageReplyMarkup({ inline_keyboard: newKeyboard })
			.catch(console.error);
	});
	bot.action(/^sum:([0-9a-f-]{36})$/i, async (ctx) => {
		const match = (ctx.callbackQuery as { data?: string }).data?.match(
			/^sum:(.+)$/i,
		);
		const articleId = match?.[1];
		if (!articleId) return;
		await ctx.answerCbQuery("Gerando resumo...");
		const article = await fetchTelegramArticle(articleId);
		if (!article) {
			await ctx.reply("❌ Notícia não encontrada.");
			return;
		}
		const fullContent =
			(await fetchFullArticle(article.url).catch(() => null)) ||
			article.content;
		const summary = await generateArticleBlurb(
			article.title,
			fullContent,
			article.category,
			await getFastModel(),
		);
		const text =
			summary ||
			article.content
				.replace(/\s+/g, " ")
				.trim()
				.slice(0, FALLBACK_SUMMARY_MAX_LEN);
		await ctx.replyWithHTML(
			`📝 <b>Resumo</b>\n${SEPARATOR}\n<b>${escapeHtml(article.title)}</b>\n\n<i>${escapeHtml(text)}</i>\n\n${articleLink(article.url, "Ler reportagem")}`,
			{ link_preview_options: { is_disabled: true } },
		);
	});
}

async function saveFeedback(
	ctx: Context,
	articleId: string,
	reaction: "like" | "dislike",
): Promise<void> {
	const chatId = ctx.chat?.id ? String(ctx.chat.id) : null;
	const userId = ctx.from?.id ? String(ctx.from.id) : null;
	if (!chatId) {
		console.error("No chat_id found for telegram feedback");
		return;
	}
	await query(
		`INSERT INTO telegram_article_feedback (article_id, chat_id, user_id, username, reaction) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (article_id, chat_id, user_id) DO UPDATE SET reaction = EXCLUDED.reaction, updated_at = NOW()`,
		[articleId, chatId, userId, ctx.from?.username ?? null, reaction],
	).catch(console.error);

	if (userId) {
		const embedding = await getArticleEmbedding(articleId);
		if (embedding) {
			await updateUserPreference(userId, embedding, reaction);
		}
	}
}

export interface TelegramArticle {
	id: string;
	title: string;
	url: string;
	source: string;
	category: string;
	content: string;
	fullContent?: string;
	company?: string;
	publishedAt?: Date | null;
	imageUrl?: string | null;
	storyId?: string | null;
	sentiment?: string | null;
	relevanceScore?: number | null;
	relevanceReasoning?: string | null;
}

export async function fetchTelegramArticle(
	id: string,
): Promise<TelegramArticle | null> {
	const result = await query<{
		id: string;
		title: string;
		url: string;
		source: string;
		category: string;
		company: string | null;
		content: string;
		publishedAt: Date | null;
		imageUrl: string | null;
		storyId: string | null;
		sentiment: string | null;
	}>(
		`SELECT na.id, na.title, na.url, na.source, na.category, na.company,
            na.content, na.published_at AS "publishedAt", na.image_url AS "imageUrl",
            sa.story_id AS "storyId",
            na.sentiment AS "sentiment"
     FROM news_articles na
     LEFT JOIN LATERAL (
       SELECT story_id FROM story_articles WHERE article_id = na.id LIMIT 1
     ) sa ON true
     WHERE na.id = $1`,
		[id],
	);
	const article = result.rows[0];
	if (!article) return null;
	return {
		...article,
		company: article.company ?? undefined,
		imageUrl: article.imageUrl ?? undefined,
		storyId: article.storyId ?? undefined,
	};
}

/**
 * Segredo do webhook derivado do token do bot: o Telegram o reenvia no header
 * X-Telegram-Bot-Api-Secret-Token, e só quem tem o token consegue forjá-lo.
 */
export function webhookSecret(): string {
	return createHash("sha256")
		.update(`fast-news-webhook:${config.telegramBotToken}`)
		.digest("hex");
}

export function isValidWebhookSecret(given: string | undefined): boolean {
	if (!config.telegramBotToken || !given) return false;
	const expected = Buffer.from(webhookSecret());
	const actual = Buffer.from(given);
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function startBot(): Promise<void> {
	if (!config.telegramEnabled || !config.telegramBotToken) return;

	const b = getBot();

	if (config.telegramBotMode === "webhook") {
		if (!config.telegramWebhookUrl) {
			console.warn(
				"[Telegram] TELEGRAM_BOT_MODE is webhook but TELEGRAM_WEBHOOK_URL is empty. Skipping webhook registration.",
			);
			return;
		}
		try {
			await b.telegram.setWebhook(config.telegramWebhookUrl, {
				secret_token: webhookSecret(),
			});
			console.log(
				`[Telegram] Webhook registered successfully: ${config.telegramWebhookUrl}`,
			);
		} catch (err) {
			console.error(
				"[Telegram] Webhook registration failed:",
				(err as Error).message,
			);
		}
		return;
	}

	if (config.telegramBotMode === "none") {
		console.log("[Telegram] Bot update updates loop disabled (none mode).");
		return;
	}

	// Clear any stale webhook that may block polling
	await b.telegram.deleteWebhook({ drop_pending_updates: true }).catch(() => {
		// webhook may not exist yet; safe to ignore
	});

	async function launchWithRetry(attempt = 1): Promise<void> {
		try {
			await b.launch();
			console.log("[Telegram] Bot started successfully.");
		} catch (err) {
			const msg = (err as Error).message;
			console.error(`[Telegram] Bot launch attempt ${attempt} failed: ${msg}`);
			if (attempt < 5 && /409|Conflict/.test(msg)) {
				const delay = Math.min(1_000 * 2 ** (attempt - 1), 30_000);
				console.log(`[Telegram] Retrying in ${delay / 1000}s...`);
				await new Promise((r) => setTimeout(r, delay));
				return launchWithRetry(attempt + 1);
			}
			if (/401|Unauthorized/.test(msg)) {
				console.error("[Telegram] Invalid bot token — aborting.");
				return;
			}
		}
	}

	launchWithRetry().catch((e) =>
		console.error("[Telegram] Bot failed to start:", (e as Error).message),
	);
}
export async function stopBot(): Promise<void> {
	bot?.stop("SIGTERM");
}
