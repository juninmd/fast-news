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

const listActiveStories = vi.fn(async () => []);
vi.mock("../../services/correlation.js", () => ({
	getGlobalGraph: vi.fn(),
	getStoryGraph: vi.fn(),
	getStoryTimeline: vi.fn(),
	listActiveStories,
}));

const { storiesRouter } = await import("./stories.js");

let server: ReturnType<ReturnType<typeof express>["listen"]>;
let base: string;

beforeAll(async () => {
	const app = express();
	app.use("/api/stories", storiesRouter);
	server = app.listen(0);
	await new Promise((r) => server.once("listening", r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => listActiveStories.mockClear());

describe("limit inválido em /api/stories não chega ao banco", () => {
	it.each([
		["abc", 20],
		["0", 20],
		["-3", 20],
		["999", 50],
		["7", 7],
	])("limit=%s → %i", async (raw, expected) => {
		const res = await fetch(`${base}/api/stories?limit=${raw}`);
		expect(res.status).toBe(200);
		expect(listActiveStories).toHaveBeenCalledWith(expected, undefined);
	});
});
