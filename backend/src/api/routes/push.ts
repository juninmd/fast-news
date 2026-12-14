import { Request, Response, Router } from "express";
import { config } from "../../config/env.js";
import { parseFilters } from "../../services/pushFilters.js";
import {
	isAllowedEndpoint,
	isWebPushEnabled,
	parseChannel,
	parseSubscription,
	removeSubscription,
	saveSubscription,
} from "../../services/webPush.js";

export const pushRouter: Router = Router();

// GET /api/push/key — VAPID public key the browser needs to subscribe.
pushRouter.get("/key", (_req: Request, res: Response) => {
	if (!isWebPushEnabled())
		return res.status(503).json({ error: "Web Push is not configured" });
	return res.json({ publicKey: config.webPush.publicKey });
});

pushRouter.post("/subscribe", async (req: Request, res: Response) => {
	if (!isWebPushEnabled())
		return res.status(503).json({ error: "Web Push is not configured" });
	const sub = parseSubscription(req.body);
	if (!sub) return res.status(400).json({ error: "Invalid subscription" });
	const filters = parseFilters(req.body?.filters);
	if (filters === undefined)
		return res.status(400).json({ error: "Invalid filters" });
	if (!(await saveSubscription(sub, parseChannel(req.body?.channel), filters)))
		return res.status(429).json({ error: "Too many subscriptions" });
	return res.status(201).json({ ok: true });
});

pushRouter.post("/unsubscribe", async (req: Request, res: Response) => {
	const endpoint = (req.body as { endpoint?: unknown } | null)?.endpoint;
	if (!isAllowedEndpoint(endpoint))
		return res.status(400).json({ error: "Invalid endpoint" });
	await removeSubscription(endpoint);
	return res.json({ ok: true });
});
