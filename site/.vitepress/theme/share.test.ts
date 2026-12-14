import { describe, expect, it, vi } from "vitest";
import { shareStory, storyUrl } from "./share";

describe("storyUrl", () => {
	it("points at the heading anchor, replacing an old hash", () => {
		expect(
			storyUrl("https://x.test/fast-news/edicoes/a#velho", "inmet-alerta"),
		).toBe("https://x.test/fast-news/edicoes/a#inmet-alerta");
	});
});

describe("shareStory", () => {
	it("prefers the native share sheet", async () => {
		const share = vi.fn().mockResolvedValue(undefined);
		expect(await shareStory("u", "t", { share } as never)).toBe("shared");
		expect(share).toHaveBeenCalledWith({ title: "t", url: "u" });
	});
	it("copies the link when sharing is unavailable", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		expect(
			await shareStory("u", "t", { clipboard: { writeText } } as never),
		).toBe("copied");
		expect(writeText).toHaveBeenCalledWith("u");
	});
	it("treats a dismissed sheet as fine and a blocked clipboard as failure", async () => {
		const abort = Object.assign(new Error("x"), { name: "AbortError" });
		expect(
			await shareStory("u", "t", {
				share: vi.fn().mockRejectedValue(abort),
			} as never),
		).toBe("shared");
		expect(
			await shareStory("u", "t", {
				clipboard: { writeText: vi.fn().mockRejectedValue(new Error("no")) },
			} as never),
		).toBe("failed");
		expect(await shareStory("u", "t", undefined)).toBe("failed");
	});
});
