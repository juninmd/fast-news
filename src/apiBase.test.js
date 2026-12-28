import { afterEach, describe, expect, it, vi } from "vitest";
import {
	API_URL,
	installNativeFetch,
	RESPONSE_TIMEOUT_MS,
	resolveApiUrl,
} from "./apiBase";

describe("apiBase", () => {
	afterEach(() => {
		delete globalThis.Capacitor;
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	function nativeFetch(spy) {
		vi.stubGlobal("fetch", spy);
		globalThis.Capacitor = { isNativePlatform: () => true };
		installNativeFetch();
		return globalThis.fetch;
	}

	it("prefixes only /api and /health paths", () => {
		expect(resolveApiUrl("/api/news?x=1")).toBe(`${API_URL}/api/news?x=1`);
		expect(resolveApiUrl("/health")).toBe(`${API_URL}/health`);
		expect(resolveApiUrl("https://r.jina.ai/x")).toBe("https://r.jina.ai/x");
	});

	it("matches the whole path segment", () => {
		for (const path of ["/api", "/api?x=1", "/health?deep=1"]) {
			expect(resolveApiUrl(path)).toBe(`${API_URL}${path}`);
		}
		for (const path of ["/apix", "/healthz", "/noticias/api/x"]) {
			expect(resolveApiUrl(path)).toBe(path);
		}
	});

	it("rewrites URL and Request objects of the local origin", async () => {
		const spy = vi.fn().mockResolvedValue({ ok: true });
		const fetch = nativeFetch(spy);
		await fetch(new URL("/api/news?x=1", location.origin));
		expect(spy.mock.calls[0][0]).toBe(`${API_URL}/api/news?x=1`);

		await fetch(
			new Request(new URL("/api/push", location.origin), {
				method: "POST",
				headers: { "x-test": "1" },
				body: "corpo",
			}),
		);
		const request = spy.mock.calls[1][0];
		expect(request.url).toBe(`${API_URL}/api/push`);
		expect(request.method).toBe("POST");
		expect(request.headers.get("x-test")).toBe("1");
		expect(await request.text()).toBe("corpo");

		const other = new URL("https://example.com/api/news");
		expect(resolveApiUrl(other)).toBe(other);
	});

	it("does not touch fetch in the browser", () => {
		const before = globalThis.fetch;
		installNativeFetch();
		expect(globalThis.fetch).toBe(before);
	});

	it("rewrites relative calls on native platforms", async () => {
		const spy = vi.fn().mockResolvedValue({ ok: true });
		await nativeFetch(spy)("/api/news");
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy.mock.calls[0][0]).toBe(`${API_URL}/api/news`);
	});

	it("gives up on a read that never answers, but not on a POST", async () => {
		vi.useFakeTimers();
		const spy = vi.fn(
			(_url, init) =>
				new Promise((_resolve, reject) => {
					init?.signal?.addEventListener("abort", () =>
						reject(init.signal.reason),
					);
				}),
		);
		const fetch = nativeFetch(spy);
		const read = expect(fetch("/api/news")).rejects.toThrow("não respondeu");
		const settled = vi.fn();
		fetch("/api/rag/chat", { method: "POST" }).then(settled, settled);
		await vi.advanceTimersByTimeAsync(RESPONSE_TIMEOUT_MS);
		await read;
		expect(settled).not.toHaveBeenCalled();
	});

	it("still obeys the caller's own abort, before and after the answer", async () => {
		const spy = vi.fn().mockResolvedValue({ ok: true });
		const fetch = nativeFetch(spy);
		const caller = new AbortController();
		await fetch("/api/news", { signal: caller.signal });
		const passed = spy.mock.calls[0][1].signal;
		expect(passed.aborted).toBe(false);
		caller.abort(); // the body may still be on its way
		expect(passed.aborted).toBe(true);
	});
});
