import { describe, expect, it } from "vitest";
import { loadRead, nextUnread, readSections, saveRead } from "./reading";

const doc = (html: string) => {
	const d = document.createElement("div");
	d.innerHTML = `<div class="vp-doc">${html}</div>`;
	return d;
};

describe("readSections", () => {
	it("counts the stories under each section", () => {
		const s = readSections(
			doc(
				'<h2 id="a">Política</h2><h3 id="a1">x</h3><h3 id="a2">y</h3><h2 id="b">Cripto</h2><h3 id="b1">z</h3>',
			),
		);
		expect(s).toEqual([
			{ id: "a", name: "Política", count: 2 },
			{ id: "b", name: "Cripto", count: 1 },
		]);
	});
	it("ignores stories before the first section and pages without any", () => {
		expect(readSections(doc('<h3 id="x">órfã</h3>'))).toEqual([]);
	});
});

describe("progress", () => {
	const secs = [
		{ id: "a", name: "A", count: 1 },
		{ id: "b", name: "B", count: 1 },
	];
	it("continues from the first unread section", () => {
		expect(nextUnread(secs, new Set(["a"]))?.id).toBe("b");
		expect(nextUnread(secs, new Set(["a", "b"]))).toBeUndefined();
	});
	it("round-trips and survives corrupt storage", () => {
		const m = new Map<string, string>();
		const st = {
			get length() {
				return m.size;
			},
			key: (i: number) => [...m.keys()][i] ?? null,
			getItem: (k: string) => m.get(k) ?? null,
			setItem: (k: string, v: string) => void m.set(k, v),
			removeItem: (k: string) => void m.delete(k),
		} as unknown as Storage;
		saveRead("/e/1", new Set(["a"]), st);
		expect([...loadRead("/e/1", st)]).toEqual(["a"]);
		m.set("ofio:read:/e/2", "{oops");
		expect(loadRead("/e/2", st).size).toBe(0);
	});
	it("keeps only the 30 most recent editions", () => {
		const m = new Map<string, string>();
		const st = {
			get length() {
				return m.size;
			},
			key: (i: number) => [...m.keys()][i] ?? null,
			getItem: (k: string) => m.get(k) ?? null,
			setItem: (k: string, v: string) => void m.set(k, v),
			removeItem: (k: string) => void m.delete(k),
		} as unknown as Storage;
		for (let d = 1; d <= 35; d++)
			saveRead(
				`/edicoes/2026-11-${String(d).padStart(2, "0")}`,
				new Set(["a"]),
				st,
			);
		expect(m.size).toBe(30);
		expect(m.has("ofio:read:/edicoes/2026-11-35")).toBe(true);
		expect(m.has("ofio:read:/edicoes/2026-11-01")).toBe(false);
	});
});
