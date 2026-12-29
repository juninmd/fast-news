import "dotenv/config";
import { closePool } from "../database/client.js";
import {
	type BackfillStep,
	backfillArticleEmbeddings,
	backfillInsightEmbeddings,
} from "../services/embeddingBackfill.js";

const DAYS = parseInt(process.env["EMBEDDINGS_BACKFILL_DAYS"] ?? "30", 10);
const BUDGET_MS =
	parseInt(process.env["EMBEDDINGS_BACKFILL_MINUTES"] ?? "50", 10) * 60_000;
const STEP = 40;

/**
 * Recomputes missing vectors within a time budget. The CronJob runs it again until
 * nothing is left, then each run costs two small queries.
 */
async function main(): Promise<number> {
	const start = Date.now();
	let total = 0;
	const steps: Array<[string, () => Promise<BackfillStep>]> = [
		["articles", () => backfillArticleEmbeddings({ limit: STEP, days: DAYS })],
		["insights", () => backfillInsightEmbeddings(STEP)],
	];
	for (const [name, step] of steps) {
		for (;;) {
			if (Date.now() - start > BUDGET_MS) {
				console.log(`[EmbeddingsBackfill] time budget used, ${total} done`);
				return 0;
			}
			const { done, tried } = await step();
			total += done;
			if (tried === 0) break;
			// The gateway is down: the next run tries again instead of looping here.
			if (done === 0) {
				console.error(`[EmbeddingsBackfill] ${name}: no vector returned`);
				return 1;
			}
			const secs = Math.round((Date.now() - start) / 1000);
			console.log(`[EmbeddingsBackfill] ${name}: ${total} in ${secs}s`);
		}
	}
	console.log(`[EmbeddingsBackfill] nothing left, ${total} done`);
	return 0;
}

main()
	.then(async (code) => {
		await closePool();
		process.exit(code);
	})
	.catch(async (err) => {
		console.error("[EmbeddingsBackfill] Failed:", (err as Error).message);
		await closePool().catch(() => undefined);
		process.exit(1);
	});
