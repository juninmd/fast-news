import type { AddressInfo } from "node:net";
import express from "express";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

// Same reaction as Postgres: a malformed uuid or LIMIT is an error, not "no rows".
const query = vi.fn(async (_sql: string, params: unknown[] = []) => {
	if (params[0] === "abc") throw new Error("invalid input syntax for uuid");
	if (params.length > 1 && !(Number(params[1]) >= 0))
		throw new Error("LIMIT must not be negative");
	return { rows: [] };
});
vi.mock("../../database/client.js", () => ({ query }));
vi.mock("../../services/cache.js", () => ({
	cacheGet: vi.fn(async () => null),
	cacheSet: vi.fn(async () => undefined),
}));
vi.mock("../../services/analysis.js", () => ({
	analyzeTopicWithRAG: vi.fn(),
	getAllTrackedTopics: vi.fn(async () => []),
	getTopicLatestAnalysis: vi.fn(),
}));
vi.mock("../adminAuth.js", () => ({
	requireAdmin: (_q: unknown, _s: unknown, next: () => void) => next(),
}));
const story = vi.fn(async (id: string) => {
	if (id === "abc") throw new Error("invalid input syntax for uuid");
	return null;
});
vi.mock("../../services/correlation.js", () => ({
	getGlobalGraph: vi.fn(),
	getStoryGraph: story,
	getStoryTimeline: story,
	listActiveStories: vi.fn(),
}));

const { storiesRouter } = await import("./stories.js");
const { topicsRouter } = await import("./topics.js");
const { forwardAsyncErrors } = await import("../asyncErrors.js");

let server: ReturnType<ReturnType<typeof express>["listen"]>;
let base: string;

beforeAll(async () => {
	const app = express();
	app.use("/api/stories", forwardAsyncErrors(storiesRouter));
	app.use("/api/topics", forwardAsyncErrors(topicsRouter));
	app.use(
		(
			_e: Error,
			_q: express.Request,
			res: express.Response,
			_n: express.NextFunction,
		) => {
			res.status(500).end();
		},
	);
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => query.mockClear());

describe("a malformed id is a missing resource, not a server failure", () => {
	it.each([
		["GET", "/api/stories/abc"],
		["GET", "/api/stories/abc/timeline"],
		["GET", "/api/topics/abc"],
		["GET", "/api/topics/abc/history"],
		["DELETE", "/api/topics/abc"],
	])("%s %s → 404", async (method, path) => {
		const res = await fetch(`${base}${path}`, { method });
		expect(res.status).toBe(404);
	});
});

it.each([
	["x", 10],
	["-3", 10],
	["0", 10],
	["999", 30],
	["5", 5],
])("topic history limit=%s → %i", async (raw, expected) => {
	const id = "123e4567-e89b-12d3-a456-426614174000";
	const res = await fetch(`${base}/api/topics/${id}/history?limit=${raw}`);
	expect(res.status).toBe(200);
	expect(query.mock.calls[0]?.[1]).toEqual([id, expected]);
});
