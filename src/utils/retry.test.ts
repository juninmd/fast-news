import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AsyncQueue, withRetry } from "./retry";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("withRetry", () => {
	it("returns the first success without retrying", async () => {
		const fn = vi.fn().mockResolvedValue("ok");
		await expect(withRetry(fn)).resolves.toBe("ok");
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it("retries with exponential backoff and reports each failed attempt", async () => {
		const fn = vi
			.fn()
			.mockRejectedValueOnce(new Error("a"))
			.mockRejectedValueOnce(new Error("b"))
			.mockResolvedValue("ok");
		const onRetry = vi.fn();
		const p = withRetry(fn, { delayMs: 100, onRetry });

		await vi.advanceTimersByTimeAsync(99);
		expect(fn).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1); // 100ms: second attempt
		expect(fn).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(199); // next delay is 200ms
		expect(fn).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(1);

		await expect(p).resolves.toBe("ok");
		expect(onRetry.mock.calls.map(([n]) => n)).toEqual([1, 2]);
	});

	it("uses a fixed delay when backoff is off", async () => {
		const fn = vi
			.fn()
			.mockRejectedValueOnce(new Error("a"))
			.mockRejectedValueOnce(new Error("b"))
			.mockResolvedValue(1);
		const p = withRetry(fn, { delayMs: 50, backoff: false, onRetry: vi.fn() });
		await vi.advanceTimersByTimeAsync(100);
		await expect(p).resolves.toBe(1);
	});

	it("rethrows the last error after maxAttempts and wraps non-Errors", async () => {
		const fn = vi.fn().mockRejectedValue("boom");
		const p = withRetry(fn, { maxAttempts: 2, delayMs: 10, onRetry: vi.fn() });
		const assertion = expect(p).rejects.toThrow("boom");
		await vi.advanceTimersByTimeAsync(10);
		await assertion;
		expect(fn).toHaveBeenCalledTimes(2);
	});
});

describe("AsyncQueue", () => {
	beforeEach(() => vi.useRealTimers());

	it("never runs more tasks than its concurrency", async () => {
		const queue = new AsyncQueue<number>(2);
		let running = 0;
		let peak = 0;
		const task = (n: number) => async () => {
			running++;
			peak = Math.max(peak, running);
			await new Promise((r) => setTimeout(r, 5));
			running--;
			return n;
		};
		const results = await Promise.all(
			[1, 2, 3, 4, 5].map((n) => queue.add(task(n))),
		);
		expect(results).toEqual([1, 2, 3, 4, 5]);
		expect(peak).toBe(2);
	});
});
