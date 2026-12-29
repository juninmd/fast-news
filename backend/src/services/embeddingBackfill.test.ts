import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
vi.mock("../database/client.js", () => ({ query }));
const embedBatch = vi.fn();
vi.mock("./embeddings.js", () => ({
	EMBED_TEXT_CHARS: 400,
	embedBatch,
	vectorToSQL: (v: number[]) => `[${v.join(",")}]`,
}));
const assignArticleToStory = vi.fn();
const buildArticleRelations = vi.fn();
vi.mock("./correlation_logic.js", () => ({
	assignArticleToStory,
	buildArticleRelations,
}));
vi.mock("../config/env.js", () => ({
	config: { ingestion: { embedBatchSize: 2, storyWindowHours: 72 } },
}));

const {
	backfillArticleEmbeddings,
	backfillInsightEmbeddings,
	embeddingText,
	embedInBatches,
} = await import("./embeddingBackfill.js");

beforeEach(() => {
	vi.resetAllMocks();
	assignArticleToStory.mockResolvedValue(null);
	buildArticleRelations.mockResolvedValue(undefined);
});

describe("embeddingText", () => {
	it("drops markup and links and stays within the limit", () => {
		expect(embeddingText("T", "<p>a  https://x.com/y b</p>")).toBe("T. a b");
		expect(embeddingText("T", "x".repeat(900))).toHaveLength(400);
	});
});

describe("embedInBatches", () => {
	it("keeps positions when one chunk fails", async () => {
		embedBatch
			.mockRejectedValueOnce(new Error("down"))
			.mockResolvedValueOnce([[3]]);
		expect(await embedInBatches(["a", "b", "c"])).toEqual([null, null, [3]]);
	});
});

describe("backfillArticleEmbeddings", () => {
	it("stores vectors and groups only recent articles", async () => {
		query.mockResolvedValueOnce({
			rows: [
				{ id: "new", title: "N", content: null, recent: true },
				{ id: "old", title: "O", content: null, recent: false },
			],
		});
		embedBatch.mockResolvedValueOnce([[1], [2]]);
		expect(await backfillArticleEmbeddings({ limit: 2, days: 30 })).toEqual({
			done: 2,
			tried: 2,
		});
		expect(query.mock.calls[1]?.[1]).toEqual(["[1]", "new"]);
		expect(query.mock.calls[2]?.[1]).toEqual(["[2]", "old"]);
		expect(assignArticleToStory).toHaveBeenCalledExactlyOnceWith("new");
		expect(buildArticleRelations).toHaveBeenCalledExactlyOnceWith("new");
	});

	it("writes nothing when the model is down", async () => {
		query.mockResolvedValueOnce({
			rows: [{ id: "a", title: "A", content: null, recent: true }],
		});
		embedBatch.mockRejectedValueOnce(new Error("down"));
		expect(await backfillArticleEmbeddings({ limit: 1, days: 3 })).toEqual({
			done: 0,
			tried: 1,
		});
		expect(query).toHaveBeenCalledTimes(1);
	});
});

describe("backfillInsightEmbeddings", () => {
	it("updates a single copy of each text", async () => {
		query.mockResolvedValueOnce({ rows: [{ id: "i1", insight: "x" }] });
		embedBatch.mockResolvedValueOnce([[7]]);
		expect(await backfillInsightEmbeddings(5)).toEqual({ done: 1, tried: 1 });
		expect(query.mock.calls[1]?.[1]).toEqual(["[7]", "i1"]);
	});
});
