import { config } from "../config/env.js";
import { query } from "../database/client.js";
import {
	assignArticleToStory,
	buildArticleRelations,
} from "./correlation_logic.js";
import { EMBED_TEXT_CHARS, embedBatch, vectorToSQL } from "./embeddings.js";

/** Texto do embedding: título + início do conteúdo, sem HTML nem URLs. */
export function embeddingText(title: string, content: string): string {
	const clean = content
		.replace(/<\/?[^>]+(>|$)/g, " ")
		.replace(/https?:\/\/\S+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return `${title}. ${clean}`.slice(0, EMBED_TEXT_CHARS);
}

/** One embed call per chunk. A failed chunk loses its vectors, not the whole run. */
export async function embedInBatches(
	texts: string[],
): Promise<(number[] | null)[]> {
	const out: (number[] | null)[] = [];
	const size = Math.max(1, config.ingestion.embedBatchSize);
	for (let i = 0; i < texts.length; i += size) {
		const chunk = texts.slice(i, i + size);
		try {
			const vectors = await embedBatch(chunk, chunk.length);
			for (let k = 0; k < chunk.length; k++) out.push(vectors[k] ?? null);
		} catch (e) {
			console.warn(
				"[embeddings] batch failed, storing without vectors:",
				(e as Error).message.slice(0, 80),
			);
			for (let k = 0; k < chunk.length; k++) out.push(null);
		}
	}
	return out;
}

export interface BackfillStep {
	done: number;
	tried: number;
}

/** Fills missing article vectors, newest first. Safe to stop and run again. */
export async function backfillArticleEmbeddings(opts: {
	limit: number;
	days: number;
}): Promise<BackfillStep> {
	const { rows } = await query<{
		id: string;
		title: string;
		content: string | null;
		recent: boolean;
	}>(
		`SELECT id, title, LEFT(content, 4000) AS content,
            created_at > NOW() - make_interval(hours => $3) AS recent
     FROM news_articles
     WHERE embedding IS NULL AND created_at > NOW() - make_interval(days => $2)
     ORDER BY created_at DESC LIMIT $1`,
		[opts.limit, opts.days, config.ingestion.storyWindowHours],
	);
	const vectors = await embedInBatches(
		rows.map((r) => embeddingText(r.title, r.content ?? "")),
	);
	let done = 0;
	for (const [i, row] of rows.entries()) {
		const vector = vectors[i];
		if (!vector) continue;
		await query("UPDATE news_articles SET embedding = $1 WHERE id = $2", [
			vectorToSQL(vector),
			row.id,
		]);
		done++;
		// Older articles only need to be searchable: their stories are closed.
		if (!row.recent) continue;
		await assignArticleToStory(row.id).catch(() => undefined);
		await buildArticleRelations(row.id).catch(() => undefined);
	}
	return { done, tried: rows.length };
}

/**
 * The same insight was stored hundreds of times. Only the newest copy of each text
 * gets a vector, so a search returns distinct insights instead of one repeated.
 */
export async function backfillInsightEmbeddings(
	limit: number,
): Promise<BackfillStep> {
	const { rows } = await query<{ id: string; insight: string }>(
		`SELECT DISTINCT ON (k.insight) k.id, k.insight
     FROM knowledge_insights k
     WHERE k.insight <> '' AND NOT EXISTS (
       SELECT 1 FROM knowledge_insights e
       WHERE e.insight = k.insight AND e.embedding IS NOT NULL)
     ORDER BY k.insight, k.created_at DESC LIMIT $1`,
		[limit],
	);
	const vectors = await embedInBatches(rows.map((r) => r.insight));
	let done = 0;
	for (const [i, row] of rows.entries()) {
		const vector = vectors[i];
		if (!vector) continue;
		await query("UPDATE knowledge_insights SET embedding = $1 WHERE id = $2", [
			vectorToSQL(vector),
			row.id,
		]);
		done++;
	}
	return { done, tried: rows.length };
}
