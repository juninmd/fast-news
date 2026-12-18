import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

// Runs public/sw.js in a sandbox and returns its push listener.
function loadPushHandler() {
	const handlers: Record<string, (e: unknown) => void> = {};
	const showNotification = vi.fn(async () => undefined);
	const sandbox = {
		self: {
			addEventListener: (type: string, fn: (e: unknown) => void) => {
				handlers[type] = fn;
			},
			location: { origin: "https://fast.news" },
			registration: { showNotification },
			clients: { claim: async () => undefined },
			skipWaiting: () => undefined,
		},
		caches: {},
		URL,
		console,
	};
	const src = readFileSync(
		resolve(__dirname, "../public/sw.js"),
		"utf8",
	).replace("__BUILD_ID__", "test");
	vm.runInNewContext(src, sandbox);
	const push = (payload: unknown) => {
		let pending: Promise<unknown> = Promise.resolve();
		handlers["push"]({
			data: payload,
			waitUntil: (p: Promise<unknown>) => {
				pending = p;
			},
		});
		return pending;
	};
	return { push, showNotification };
}

describe("sw push handler", () => {
	it("payload JSON vira título, corpo e url", async () => {
		const { push, showNotification } = loadPushHandler();
		await push({
			json: () => ({ title: "Oi", body: "Corpo", url: "/x" }),
			text: async () => "",
		});
		expect(showNotification).toHaveBeenCalledWith(
			"Oi",
			expect.objectContaining({ body: "Corpo", data: { url: "/x" } }),
		);
	});

	it("payload que não é JSON usa o texto como corpo, não uma Promise", async () => {
		const { push, showNotification } = loadPushHandler();
		await push({
			json: () => {
				throw new SyntaxError("not json");
			},
			text: async () => "texto puro",
		});
		const options = showNotification.mock.calls[0][1] as { body: string };
		expect(options.body).toBe("texto puro");
	});

	it("payload cujo json() rejeita em vez de lançar ainda usa text()", async () => {
		const { push, showNotification } = loadPushHandler();
		await push({
			json: () => Promise.reject(new SyntaxError("not json")),
			text: async () => "texto puro",
		});
		expect(showNotification).toHaveBeenCalledWith(
			"Fast News",
			expect.objectContaining({ body: "texto puro" }),
		);
	});

	it("ignora campos que não são strings no payload JSON", async () => {
		const { push, showNotification } = loadPushHandler();
		await push({
			json: async () => ({ title: 42, body: null, url: ["/x"] }),
			text: async () => "",
		});
		expect(showNotification).toHaveBeenCalledWith(
			"Fast News",
			expect.objectContaining({ body: "", data: { url: "/" } }),
		);
	});
});
