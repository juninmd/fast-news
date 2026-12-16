import * as webpush from "web-push";
import { config } from "../config/env.js";
import { query } from "../database/client.js";
import {
	matchesTarget,
	type PushFilters,
	type PushTarget,
} from "./pushFilters.js";

export type PushChannel = "app" | "edition";

export function parseChannel(raw: unknown): PushChannel {
	return raw === "edition" ? "edition" : "app";
}

export interface PushSubscriptionInput {
	endpoint: string;
	keys: { p256dh: string; auth: string };
}

/** Browser push services; the server POSTs to the endpoint, so arbitrary hosts would be SSRF. */
const PUSH_HOSTS = [
	"fcm.googleapis.com",
	"updates.push.services.mozilla.com",
	"push.services.mozilla.com",
	"notify.windows.com",
	"push.apple.com",
];
const B64URL = /^[A-Za-z0-9_-]{16,200}={0,2}$/;
const MAX_SUBSCRIPTIONS = 5_000;

export function isWebPushEnabled(cfg = config.webPush): boolean {
	return Boolean(cfg.publicKey && cfg.privateKey && cfg.subject);
}

export function isAllowedEndpoint(raw: unknown): raw is string {
	if (typeof raw !== "string" || raw.length > 600) return false;
	try {
		const u = new URL(raw);
		return (
			u.protocol === "https:" &&
			!u.username &&
			!u.port &&
			PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))
		);
	} catch {
		return false;
	}
}

export function parseSubscription(body: unknown): PushSubscriptionInput | null {
	const b = body as Partial<PushSubscriptionInput> | null;
	if (!b || !isAllowedEndpoint(b.endpoint)) return null;
	const { p256dh, auth } = b.keys ?? ({} as Record<string, unknown>);
	if (typeof p256dh !== "string" || !B64URL.test(p256dh)) return null;
	if (typeof auth !== "string" || !B64URL.test(auth)) return null;
	return { endpoint: b.endpoint, keys: { p256dh, auth } };
}

/** False when the table is full, so an open endpoint cannot grow it without bound. */
export async function saveSubscription(
	sub: PushSubscriptionInput,
	channel: PushChannel = "app",
	filters: PushFilters | null = null,
): Promise<boolean> {
	const res = await query(
		`INSERT INTO push_subscriptions (endpoint, p256dh, auth, channel, filters)
		 SELECT $1, $2, $3, $5, $6::jsonb
		 WHERE EXISTS (SELECT 1 FROM push_subscriptions WHERE endpoint = $1)
		    OR (SELECT COUNT(*) FROM push_subscriptions) < $4
		 ON CONFLICT (endpoint) DO UPDATE
		   SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, channel = EXCLUDED.channel,
		       filters = EXCLUDED.filters`,
		[
			sub.endpoint,
			sub.keys.p256dh,
			sub.keys.auth,
			MAX_SUBSCRIPTIONS,
			channel,
			filters ? JSON.stringify(filters) : null,
		],
	);
	return (res.rowCount ?? 0) > 0;
}

export async function removeSubscription(endpoint: string): Promise<void> {
	await query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
}

export interface PushPayload {
	title: string;
	body: string;
	url: string;
}

let configured = false;
function ensureConfigured(): void {
	if (configured) return;
	webpush.setVapidDetails(
		config.webPush.subject,
		config.webPush.publicKey,
		config.webPush.privateKey,
	);
	configured = true;
}

/**
 * Sends to every subscriber of a channel; gone endpoints (404/410) are pruned.
 * With a target, subscribers that chose filters only get what matches. Never throws.
 */
export async function sendPushToAll(
	payload: PushPayload,
	channel: PushChannel = "app",
	target?: PushTarget,
): Promise<{ sent: number; pruned: number }> {
	if (!isWebPushEnabled()) return { sent: 0, pruned: 0 };
	try {
		ensureConfigured();
		const { rows } = await query<{
			endpoint: string;
			p256dh: string;
			auth: string;
			filters?: PushFilters | null;
		}>(
			`SELECT endpoint, p256dh, auth, filters FROM push_subscriptions WHERE channel = $1`,
			[channel],
		);
		const body = JSON.stringify(payload);
		let sent = 0;
		const gone: string[] = [];
		await Promise.all(
			rows.map(async (r) => {
				if (target && !matchesTarget(r.filters, target)) return;
				try {
					await webpush.sendNotification(
						{ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
						body,
						{ TTL: 3600, timeout: 10_000 },
					);
					sent++;
				} catch (err) {
					const status = (err as { statusCode?: number }).statusCode;
					if (status === 404 || status === 410) gone.push(r.endpoint);
				}
			}),
		);
		if (gone.length)
			await query(`DELETE FROM push_subscriptions WHERE endpoint = ANY($1)`, [
				gone,
			]);
		return { sent, pruned: gone.length };
	} catch (err) {
		console.warn("[webPush] send failed:", (err as Error).message);
		return { sent: 0, pruned: 0 };
	}
}

/**
 * Pushes the top freshly ingested stories: credible, scored at or above the
 * threshold by the relevance pass, each at most once, capped per run.
 */
export async function pushTopStories(articleIds: string[]): Promise<number> {
	if (!isWebPushEnabled() || !articleIds.length) return 0;
	const { rows } = await query<{ id: string; title: string; outlet: string }>(
		`UPDATE news_articles SET push_sent_at = NOW()
		 WHERE id IN (
		   SELECT id FROM news_articles
		   WHERE id = ANY($1::uuid[]) AND push_sent_at IS NULL
		     AND relevance_score >= $2
		     AND (fake_news_score IS NULL OR fake_news_score <= 6)
		   ORDER BY relevance_score DESC, published_at DESC NULLS LAST
		   LIMIT $3)
		 RETURNING id, title, COALESCE(outlet, source) AS outlet`,
		[articleIds, config.webPush.minRelevance, config.webPush.maxPerRun],
	);
	for (const a of rows)
		await sendPushToAll({
			title: a.outlet,
			body: a.title,
			url: `${config.publicUrl}/?article=${a.id}`,
		});
	return rows.length;
}
