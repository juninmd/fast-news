import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { gotoFeed, mockBackend } from "./fixtures";

// Known contrast debt (design-token decision, tracked separately). Entries must
// only shrink: a new color-contrast node outside this list fails the build.
const KNOWN_CONTRAST_DEBT = [
	'[role="tab"]',
	"bg-accent-primary",
	"bg-\\[var\\(--accent-soft\\)\\]",
];

// Gate on serious/critical WCAG A/AA violations; minor ones stay visible in the
// report without blocking merges.
async function blockingViolations(page: import("@playwright/test").Page) {
	const results = await new AxeBuilder({ page })
		.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
		.analyze();
	return results.violations
		.filter((v) => v.impact === "serious" || v.impact === "critical")
		.map((v) => ({
			id: v.id,
			impact: v.impact,
			nodes: v.nodes
				.map((n) => n.target.join(" "))
				.filter(
					(t) =>
						v.id !== "color-contrast" ||
						!KNOWN_CONTRAST_DEBT.some((k) => t.includes(k)),
				),
		}))
		.filter((v) => v.nodes.length > 0);
}

test.describe("Accessibility (axe)", () => {
	test.beforeEach(async ({ page }) => {
		await mockBackend(page);
	});

	test("briefing view has no serious violations", async ({ page }) => {
		await page.goto("/");
		await expect(
			page.getByRole("navigation", { name: "Navegação principal" }),
		).toBeVisible();
		expect(await blockingViolations(page)).toEqual([]);
	});

	test("feed view has no serious violations", async ({ page }) => {
		await gotoFeed(page);
		await expect(page.locator("article").first()).toBeVisible();
		expect(await blockingViolations(page)).toEqual([]);
	});

	test("mobile viewport has no serious violations", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		expect(await blockingViolations(page)).toEqual([]);
	});
});
