import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DateCell } from "@/widgets/database-view/ui/date-cell";

const renderCell = (value: unknown) => {
	const onChange = vi.fn();
	render(<DateCell name='Due' value={value} interactive onChange={onChange} />);
	return onChange;
};

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

describe("DateCell time", () => {
	it("adds a default start time with the browser time zone when Include time is turned on", async () => {
		const user = userEvent.setup();
		const onChange = renderCell({ start: "2026-11-20" });

		await user.click(screen.getByRole("button", { name: "Due" }));
		await user.click(screen.getByRole("switch", { name: "Include time" }));

		expect(onChange).toHaveBeenLastCalledWith({
			start: "2026-11-20T09:00",
			timeZone,
		});
	});

	it("saves a picked start time and keeps the stored time zone", async () => {
		const user = userEvent.setup();
		const onChange = renderCell({
			start: "2026-11-20T09:00",
			end: "2026-11-20T10:30",
			timeZone: "Asia/Ho_Chi_Minh",
		});

		await user.click(screen.getByRole("button", { name: "Due" }));
		fireEvent.change(screen.getByLabelText("Start time"), {
			target: { value: "08:15" },
		});

		expect(onChange).toHaveBeenLastCalledWith({
			start: "2026-11-20T08:15",
			end: "2026-11-20T10:30",
			timeZone: "Asia/Ho_Chi_Minh",
		});
	});

	it("goes back to a date-only value when Include time is turned off", async () => {
		const user = userEvent.setup();
		const onChange = renderCell({
			start: "2026-11-20T09:00",
			timeZone: "Asia/Ho_Chi_Minh",
		});

		await user.click(screen.getByRole("button", { name: "Due" }));
		await user.click(screen.getByRole("switch", { name: "Include time" }));

		expect(onChange).toHaveBeenLastCalledWith({ start: "2026-11-20" });
	});
});
