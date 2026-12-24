import { expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
vi.mock("../database/client.js", () => ({ query }));
vi.mock("./cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(),
}));

import { getTrends } from "./trendsStore.js";

it("asks for the outlet, so section feeds of one paper count once", async () => {
	query.mockResolvedValue({ rows: [] });
	await getTrends(24);
	expect(query.mock.calls[0]?.[0]).toContain(
		"COALESCE(outlet, source) AS source",
	);
});
