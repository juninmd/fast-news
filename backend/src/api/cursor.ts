/** Keyset cursor over (published_at DESC NULLS LAST, id DESC); opaque to clients. */
export interface FeedCursor {
	/** Postgres timestamptz text at full µs precision, or null for undated rows. */
	ts: string | null;
	id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TS = /^\d{4}-\d{2}-\d{2}[ T][\d:.]+(Z|[+-]\d{2}(:?\d{2})?)?$/;

export function encodeCursor(c: FeedCursor): string {
	return Buffer.from(JSON.stringify([c.ts, c.id])).toString("base64url");
}

/** Returns null for anything malformed, so a forged cursor can never reach SQL. */
export function decodeCursor(raw: unknown): FeedCursor | null {
	if (typeof raw !== "string" || raw.length > 200) return null;
	try {
		const [ts, id] = JSON.parse(Buffer.from(raw, "base64url").toString());
		if (typeof id !== "string" || !UUID.test(id)) return null;
		if (ts !== null && (typeof ts !== "string" || !TS.test(ts))) return null;
		return { ts, id };
	} catch {
		return null;
	}
}

/** WHERE fragment selecting rows strictly after the cursor; params are $-indexes. */
export function afterCursorSql(
	alias: string,
	c: FeedCursor,
	tsParam: number,
	idParam: number,
): string {
	if (c.ts === null)
		return `(${alias}.published_at IS NULL AND ${alias}.id < $${idParam}::uuid)`;
	return `(${alias}.published_at < $${tsParam}::timestamptz
      OR (${alias}.published_at = $${tsParam}::timestamptz AND ${alias}.id < $${idParam}::uuid)
      OR ${alias}.published_at IS NULL)`;
}
