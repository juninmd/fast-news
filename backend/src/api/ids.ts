const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Postgres rejects a malformed uuid with an error, which would surface as a 500. */
export function isUuid(raw: unknown): raw is string {
	return typeof raw === "string" && UUID.test(raw);
}
