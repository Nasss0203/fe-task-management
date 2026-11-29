import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PropertyType, type Database } from "@/entities/database/model/database.types";
import { CalendarView } from "@/widgets/database-view/ui/calendar-view";

import { renderWithIntl } from "../utils/render-with-intl";

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
	usePathname: () => "/",
	useSearchParams: () => new URLSearchParams(),
}));

const database = {
	id: "db",
	name: "Plan",
	properties: [
		{ id: "title", name: "Name", type: PropertyType.TITLE, options: [], position: "0" },
		{ id: "due", name: "Due", type: PropertyType.DATE, options: [], position: "1" },
	],
} as unknown as Database;

describe("CalendarView in Vietnamese", () => {
	it("translates the toolbar and the FullCalendar weekday headers", async () => {
		renderWithIntl(
			<QueryClientProvider client={new QueryClient()}>
				<CalendarView database={database} rows={[]} onOpenRow={vi.fn()} />
			</QueryClientProvider>,
			{ locale: "vi" },
		);

		expect(screen.getByRole("button", { name: "Hôm nay" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Tháng sau" })).toBeInTheDocument();
		expect((await screen.findAllByText(/^(Th 2|Thứ Hai|T2)$/)).length).toBeGreaterThan(0);
	});
});
