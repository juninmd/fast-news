import { expect, test } from "@playwright/test";

// Lighthouse 12+ dropped its PWA category, so installability is asserted here.
test.describe("PWA manifest", () => {
	test("is linked and installable", async ({ page, request }) => {
		await page.goto("/");
		const href = await page
			.locator('link[rel="manifest"]')
			.getAttribute("href");
		expect(href).toBeTruthy();

		const res = await request.get(new URL(href as string, page.url()).href);
		expect(res.ok()).toBe(true);
		const manifest = await res.json();

		expect(manifest.name || manifest.short_name).toBeTruthy();
		expect(manifest.start_url).toBeTruthy();
		expect(["standalone", "fullscreen", "minimal-ui"]).toContain(
			manifest.display,
		);
		const sizes = (manifest.icons ?? []).map((i: { sizes: string }) => i.sizes);
		expect(sizes.some((s: string) => s.includes("192"))).toBe(true);
		expect(sizes.some((s: string) => s.includes("512"))).toBe(true);
	});
});
