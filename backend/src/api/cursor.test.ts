import { describe, expect, it } from "vitest";
import { afterCursorSql, decodeCursor, encodeCursor } from "./cursor.js";

const ID = "123e4567-e89b-12d3-a456-426614174000";
const b64 = (s: string) => Buffer.from(s).toString("base64url");

describe("feed cursor", () => {
	it("round-trips with µs precision and undated rows", () => {
		const dated = { ts: "2026-12-01 21:00:00.123456+00", id: ID };
		expect(decodeCursor(encodeCursor(dated))).toEqual(dated);
		expect(decodeCursor(encodeCursor({ ts: null, id: ID }))).toEqual({
			ts: null,
			id: ID,
		});
	});

	it.each([
		undefined,
		"",
		"%%%",
		["a"],
		b64(`["x'; select 1;--","${ID}"]`),
		b64('["2026-12-01T00:00:00Z","nope"]'),
		b64(`["2026-13-45 99:99:99+00","${ID}"]`),
		b64(`["2026-02-30 10:00:00+00","${ID}"]`),
		"a".repeat(500),
	])("rejects forged or malformed input %#", (raw) => {
		expect(decodeCursor(raw)).toBeNull();
	});

	it("keeps undated rows last: a dated cursor reaches them, an undated one never goes back to dated", () => {
		const dated = afterCursorSql(
			"na",
			{ ts: "2026-01-01T00:00:00Z", id: ID },
			3,
			4,
		);
		expect(dated).toContain("na.published_at IS NULL");
		const undated = afterCursorSql("na", { ts: null, id: ID }, 3, 4);
		expect(undated).toContain("IS NULL AND");
		expect(undated).not.toContain("$3");
	});
});
