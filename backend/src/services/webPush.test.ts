import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
const sendNotification = vi.fn();
vi.mock("../database/client.js", () => ({ query }));
// web-push 4 is ESM-only and exposes named exports (no default export).
vi.mock("web-push", () => ({
	setVapidDetails: vi.fn(),
	sendNotification,
}));
vi.mock("../config/env.js", () => ({
	config: {
		publicUrl: "https://x.test",
		webPush: {
			publicKey: "pub",
			privateKey: "priv",
			subject: "mailto:a@b.test",
			minRelevance: 9,
			maxPerRun: 3,
		},
	},
}));

const {
	isAllowedEndpoint,
	parseChannel,
	parseSubscription,
	sendPushToAll,
	pushTopStories,
} = await import("./webPush.js");

const keys = { p256dh: "A".repeat(20), auth: "B".repeat(20) };

beforeEach(() => {
	query.mockReset();
	sendNotification.mockReset();
});

describe("subscription validation (the server POSTs to this URL)", () => {
	it.each([
		"http://fcm.googleapis.com/fcm/send/x",
		"https://127.0.0.1/x",
		"https://evil.test/fcm.googleapis.com",
		"https://fcm.googleapis.com.evil.test/x",
		"https://user@fcm.googleapis.com/x",
		"https://fcm.googleapis.com:8443/x",
		"not a url",
		42,
	])("rejects %s", (u) => expect(isAllowedEndpoint(u)).toBe(false));

	it("accepts real push services and well-formed keys only", () => {
		const endpoint = "https://updates.push.services.mozilla.com/wpush/v2/x";
		expect(parseSubscription({ endpoint, keys })?.endpoint).toBe(endpoint);
		expect(
			parseSubscription({ endpoint, keys: { ...keys, auth: "!!" } }),
		).toBeNull();
		expect(parseSubscription({ endpoint })).toBeNull();
		expect(parseSubscription(null)).toBeNull();
	});
});

describe("sendPushToAll", () => {
	it("prunes endpoints the push service reports gone and keeps the rest", async () => {
		query
			.mockResolvedValueOnce({
				rows: [
					{ endpoint: "https://fcm.googleapis.com/a", ...keys },
					{ endpoint: "https://fcm.googleapis.com/b", ...keys },
				],
			})
			.mockResolvedValueOnce({ rows: [] });
		sendNotification.mockImplementation(async (s: { endpoint: string }) => {
			if (s.endpoint.endsWith("/b")) throw { statusCode: 410 };
		});
		const out = await sendPushToAll({ title: "t", body: "b", url: "u" });
		expect(out).toEqual({ sent: 1, pruned: 1 });
		expect(query.mock.calls[1]![1]).toEqual([["https://fcm.googleapis.com/b"]]);
	});

	it("a transient failure does not delete the subscription", async () => {
		query.mockResolvedValueOnce({
			rows: [{ endpoint: "https://fcm.googleapis.com/a", ...keys }],
		});
		sendNotification.mockRejectedValue({ statusCode: 500 });
		expect(await sendPushToAll({ title: "t", body: "b", url: "u" })).toEqual({
			sent: 0,
			pruned: 0,
		});
		expect(query).toHaveBeenCalledTimes(1);
	});
});

describe("edition filters", () => {
	it("only notifies subscribers whose filters match the edition", async () => {
		query.mockResolvedValueOnce({
			rows: [
				{ endpoint: "https://fcm.googleapis.com/all", ...keys, filters: null },
				{
					endpoint: "https://fcm.googleapis.com/crypto",
					...keys,
					filters: { sections: ["Cripto"], keywords: [] },
				},
				{
					endpoint: "https://fcm.googleapis.com/sports",
					...keys,
					filters: { sections: ["Esportes"], keywords: [] },
				},
			],
		});
		sendNotification.mockResolvedValue(undefined);
		const out = await sendPushToAll(
			{ title: "t", body: "b", url: "u" },
			"edition",
			{ sections: ["Cripto"], text: "" },
		);
		expect(out.sent).toBe(2);
		const sent = sendNotification.mock.calls.map((c) => c[0].endpoint);
		expect(sent).not.toContain("https://fcm.googleapis.com/sports");
	});
});

describe("pushTopStories", () => {
	it("claims articles in SQL (once, capped, credible) before sending", async () => {
		query
			.mockResolvedValueOnce({ rows: [{ id: "i1", title: "T", outlet: "O" }] })
			.mockResolvedValueOnce({ rows: [] });
		expect(await pushTopStories(["i1", "i2"])).toBe(1);
		const [sql, params] = query.mock.calls[0]!;
		expect(sql).toContain("push_sent_at IS NULL");
		expect(sql).toContain("fake_news_score");
		expect(params).toEqual([["i1", "i2"], 9, 3]);
	});

	it("does nothing without articles", async () => {
		expect(await pushTopStories([])).toBe(0);
		expect(query).not.toHaveBeenCalled();
	});
});

describe("channels", () => {
	it("only the edition channel is opt-in; anything else is the app", () => {
		expect(parseChannel("edition")).toBe("edition");
		expect(parseChannel("app")).toBe("app");
		expect(parseChannel("x; DROP")).toBe("app");
		expect(parseChannel(undefined)).toBe("app");
	});

	it("sends only to subscribers of the requested channel", async () => {
		query.mockResolvedValueOnce({ rows: [] });
		await sendPushToAll({ title: "t", body: "b", url: "u" }, "edition");
		expect(query.mock.calls[0]![0]).toContain("WHERE channel = $1");
		expect(query.mock.calls[0]![1]).toEqual(["edition"]);
	});
});
