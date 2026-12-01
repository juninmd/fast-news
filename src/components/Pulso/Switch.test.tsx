import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

describe("Switch", () => {
	it("is a labelled switch that reports the inverted value", async () => {
		const onChange = vi.fn();
		render(
			<Switch id="s" label="Modo foco" checked={false} onChange={onChange} />,
		);
		const sw = screen.getByRole("switch", { name: "Modo foco" });
		expect(sw).toHaveAttribute("aria-checked", "false");
		await userEvent.click(sw);
		expect(onChange).toHaveBeenCalledWith(true);
	});

	it("toggles from the label too", async () => {
		const onChange = vi.fn();
		render(<Switch id="s" label="Modo foco" checked onChange={onChange} />);
		await userEvent.click(screen.getByText("Modo foco"));
		expect(onChange).toHaveBeenCalledWith(false);
	});
});
