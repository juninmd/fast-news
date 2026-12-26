/** Keyset cursor over (published_at DESC NULLS LAST, id DESC); opaque to clients. */
export interface FeedCursor {
	/** Postgres timestamptz text at full µs precision, or null for undated rows. */
	ts: string | null;
	id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TS =
	/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}(:?\d{2})?)?$/;

/** Shape alone is not enough: 2026-13-45 99:99 would reach SQL and error there. */
function isRealTimestamp(ts: string): boolean {
	const m = TS.exec(ts);
	if (!m) return false;
	const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
	if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 60)
		return false;
	const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
	const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
		month - 1
	];
	return day >= 1 && day <= (days ?? 0);
}

export function encodeCursor(c: FeedCursor): string {
	return Buffer.from(JSON.stringify([c.ts, c.id])).toString("base64url");
}

/** Returns null for anything malformed, so a forged cursor can never reach SQL. */
export function decodeCursor(raw: unknown): FeedCursor | null {
	if (typeof raw !== "string" || raw.length > 200) return null;
	try {
		const [ts, id] = JSON.parse(Buffer.from(raw, "base64url").toString());
		if (typeof id !== "string" || !UUID.test(id)) return null;
		if (ts !== null && (typeof ts !== "string" || !isRealTimestamp(ts)))
			return null;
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
