import { describe, expect, it } from "vitest";
import { PropertyType } from "@/entities/database/model/database.types";
import { formatDatabaseDate } from "@/entities/database/ui/database-visuals";
import { groupRows } from "@/widgets/database-view/lib/group-rows";

const checkbox = {
	id: "done",
	name: "Done",
	type: PropertyType.CHECKBOX,
	options: [],
} as never;

describe("database translations", () => {
	it("formats dates for the chosen locale and keeps English by default", () => {
		const value = { start: "2026-11-20" };
		expect(formatDatabaseDate(value)).toBe("Nov 20, 2026");
		expect(formatDatabaseDate(value, "vi-VN")).toBe("20 thg 11, 2026");
	});

	it("takes translated group names", () => {
		const names = groupRows([], checkbox, {
			checked: "Đã chọn",
			unchecked: "Chưa chọn",
			none: (name) => `Không có ${name}`,
		}).map((group) => group.name);
		expect(names).toEqual(["Đã chọn", "Chưa chọn"]);
	});
});
