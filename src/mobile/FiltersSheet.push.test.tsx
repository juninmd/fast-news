import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { DEFAULT_FILTERS, FiltersSheet } from "./FiltersSheet";

const enablePush = vi.fn(async () => "on" as const);
vi.mock("../lib/webPush", () => ({
	readPushState: vi.fn(async () => "off"),
	enablePush: () => enablePush(),
	disablePush: vi.fn(),
}));

it("lets a phone reader turn notifications on", async () => {
	render(
		<FiltersSheet
			open
			filters={DEFAULT_FILTERS}
			onChange={vi.fn()}
			onClose={vi.fn()}
		/>,
	);
	const toggle = await screen.findByRole("switch", {
		name: "Notificações de destaques",
	});
	await userEvent.click(toggle);
	expect(enablePush).toHaveBeenCalled();
	expect(toggle).toBeChecked();
});
