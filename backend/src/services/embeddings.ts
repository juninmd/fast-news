import { embed, embedMany } from "ai";
import { config } from "../config/env.js";
import { getEmbeddingModel } from "./aiProvider.js";
import { cacheWrap, hashKey } from "./cache.js";

/**
 * Embeddings go through a LiteLLM deployment that can enter cooldown; without a
 * deadline a cold model left the HTTP request hanging until the client gave up.
 * Ingestion passes its own signal, everything else (search, analyses) gets this one.
 */
function deadline(abortSignal?: AbortSignal): AbortSignal {
	return abortSignal ?? AbortSignal.timeout(config.ai.embeddingTimeoutMs);
}

/** Longer text barely changes the neighbours found and costs 60% more CPU time. */
export const EMBED_TEXT_CHARS = 400;

/** embeddinggemma was trained with a task prefix on each side; other models take raw text. */
function withPrefix(kind: "query" | "document", text: string): string {
	const model = config.ai.embeddingModel || config.ollama.embeddingModel;
	const value = text.slice(0, EMBED_TEXT_CHARS);
	if (!model.includes("embeddinggemma")) return value;
	return kind === "query"
		? `task: search result | query: ${value}`
		: `title: none | text: ${value}`;
}

export async function embedDocument(
	text: string,
	abortSignal?: AbortSignal,
): Promise<number[]> {
	return embedValue(withPrefix("document", text), abortSignal);
}

async function embedValue(
	value: string,
	abortSignal?: AbortSignal,
): Promise<number[]> {
	const model = await getEmbeddingModel();
	// Caller treats embedding failure as best-effort (stores without vector).
	// The AI SDK's default retries are useless against a LiteLLM deployment
	// cooldown ("try again in 300 seconds") and were adding retry/backoff
	// overhead to every article during a rate-limited window, multiplying into
	// tens of minutes across a run and starving the CronJob's time budget.
	const { embedding } = await embed({
		model,
		value,
		abortSignal: deadline(abortSignal),
		maxRetries: 0,
	});
	return embedding;
}

/** Buscas se repetem ("selic", "openai"): o vetor da mesma consulta vem do Redis. */
const QUERY_EMBEDDING_TTL_SECONDS = 7 * 24 * 3600;

export async function embedQuery(text: string): Promise<number[]> {
	const normalized = text.trim().toLowerCase().replace(/\s+/g, " ");
	// O modelo entra na chave: trocar EMBEDDING_MODEL não pode servir vetor de outro espaço.
	return cacheWrap(
		hashKey(
			"emb:query",
			"litellm",
			config.ai.embeddingModel || config.ollama.embeddingModel,
			normalized,
		),
		QUERY_EMBEDDING_TTL_SECONDS,
		() => embedValue(withPrefix("query", normalized)),
	);
}

export async function embedBatch(
	texts: string[],
	chunkSize = 20,
): Promise<number[][]> {
	const model = await getEmbeddingModel();
	const results: number[][] = [];

	for (let i = 0; i < texts.length; i += chunkSize) {
		const chunk = texts
			.slice(i, i + chunkSize)
			.map((t) => withPrefix("document", t));
		const { embeddings } = await embedMany({
			model,
			values: chunk,
			abortSignal: deadline(),
			maxRetries: 0,
		});
		results.push(...embeddings);
	}

	return results;
}

export function vectorToSQL(embedding: number[]): string {
	return `[${embedding.join(",")}]`;
}
