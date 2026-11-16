import { describe, expect, it } from "vitest";

import {
	PropertyType,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";
import { formatDatabaseDate } from "@/entities/database/ui/database-visuals";
import { sortRows } from "@/widgets/database-view/lib/sort-rows";

const due: DatabaseProperty = {
	id: "due",
	name: "Due",
	type: PropertyType.DATE,
	isDefault: false,
	isHideable: true,
	position: "0",
	options: [],
};

const row = (id: string, value: unknown): DatabaseRow => ({
	id,
	databaseId: "db",
	values: [{ id: `${id}-due`, propertyId: "due", value }],
});

describe("formatDatabaseDate with times", () => {
	it("keeps date-only values unchanged", () => {
		expect(formatDatabaseDate({ start: "2026-11-20" })).toBe("Nov 20, 2026");
	});

	it("shows the start time and only the end time on the same day", () => {
		expect(
			formatDatabaseDate({
				start: "2026-11-20T09:00",
				end: "2026-11-20T10:30",
				timeZone: "Asia/Ho_Chi_Minh",
			}),
		).toBe("Nov 20, 2026 9:00 AM → 10:30 AM");
	});

	it("shows both days when a timed range spans days", () => {
		expect(
			formatDatabaseDate({
				start: "2026-11-20T21:00",
				end: "2026-11-21T01:00",
				timeZone: "Asia/Ho_Chi_Minh",
			}),
		).toBe("Nov 20, 2026 9:00 PM → Nov 21, 2026 1:00 AM");
	});
});

describe("sortRows with times", () => {
	it("orders a day before its timed rows and timed rows by time", () => {
		const rows = [
			row("afternoon", { start: "2026-11-20T15:00", timeZone: "UTC" }),
			row("day", { start: "2026-11-20" }),
			row("morning", { start: "2026-11-20T09:00", timeZone: "UTC" }),
			row("before", { start: "2026-11-19T23:00", timeZone: "UTC" }),
		];

		const sorted = sortRows(rows, [due], [{ propertyId: "due", direction: "asc" }]);

		expect(sorted.map((item) => item.id)).toEqual([
			"before",
			"day",
			"morning",
			"afternoon",
		]);
	});
});
