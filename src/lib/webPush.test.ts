import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicKey, urlBase64ToUint8Array } from "./webPush";

describe("webPush", () => {
	afterEach(() => vi.restoreAllMocks());

	it("decodes url-safe base64 VAPID keys", () => {
		expect(Array.from(urlBase64ToUint8Array("AQID"))).toEqual([1, 2, 3]);
		expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([251, 255]);
	});

	it("returns null when the backend has no VAPID keys (503)", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("{}", { status: 503 })),
		);
		expect(await fetchPublicKey()).toBeNull();
	});

	it("returns the key on 200 and throws on other errors", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json({ publicKey: "abc" })),
		);
		expect(await fetchPublicKey()).toBe("abc");
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("", { status: 500 })),
		);
		await expect(fetchPublicKey()).rejects.toThrow("HTTP 500");
	});
});
