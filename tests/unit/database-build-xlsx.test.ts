import { describe, expect, it } from "vitest";

import {
	PropertyType,
	type DatabasePerson,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";
import {
	buildXlsxSheet,
	formatCellForXlsx,
	getXlsxFileName,
	toXlsxDate,
} from "@/widgets/database-view/lib/build-xlsx";

const property = (
	id: string,
	type: PropertyType,
	options: DatabaseProperty["options"] = [],
): DatabaseProperty => ({
	id,
	name: id,
	type,
	isDefault: false,
	isHideable: true,
	position: "0",
	options,
});

const row = (id: string, values: Record<string, unknown>): DatabaseRow => ({
	id,
	databaseId: "db",
	values: Object.entries(values).map(([propertyId, value]) => ({
		id: `${id}-${propertyId}`,
		propertyId,
		value,
	})),
});

const people: DatabasePerson[] = [
	{ user_id: "u1", full_name: "Nguyễn Văn A", avatar_url: null },
];
const peopleById = new Map(people.map((person) => [person.user_id, person]));

const options = [
	{ id: "todo", name: "Todo", color: null, position: "0" },
	{ id: "done", name: "Done", color: null, position: "1" },
];

describe("formatCellForXlsx", () => {
	it("keeps numbers as numbers and checkboxes as booleans", () => {
		expect(formatCellForXlsx(property("n", PropertyType.NUMBER), 1500000, peopleById)).toBe(1500000);
		expect(formatCellForXlsx(property("c", PropertyType.CHECKBOX), true, peopleById)).toBe(true);
		expect(formatCellForXlsx(property("c", PropertyType.CHECKBOX), false, peopleById)).toBe(false);
	});

	it("keeps phone numbers and formula-like text as plain text", () => {
		expect(formatCellForXlsx(property("p", PropertyType.PHONE), "0901234567", peopleById)).toBe("0901234567");
		expect(formatCellForXlsx(property("t", PropertyType.TEXT), "=1+1", peopleById)).toBe("=1+1");
	});

	it("writes option and people names and leaves deleted ones empty", () => {
		const status = property("s", PropertyType.STATUS, options);
		const tags = property("m", PropertyType.MULTI_SELECT, options);
		const owner = property("o", PropertyType.PERSON);

		expect(formatCellForXlsx(status, "done", peopleById)).toBe("Done");
		expect(formatCellForXlsx(tags, ["todo", "done"], peopleById)).toBe("Todo, Done");
		expect(formatCellForXlsx(owner, ["u1"], peopleById)).toBe("Nguyễn Văn A");
		expect(formatCellForXlsx(status, "gone", peopleById)).toBeNull();
		expect(formatCellForXlsx(owner, ["ghost"], peopleById)).toBeNull();
	});

	it("leaves file and read-only system columns empty", () => {
		expect(formatCellForXlsx(property("f", PropertyType.FILE), ["a"], peopleById)).toBeNull();
		expect(
			formatCellForXlsx(property("u", PropertyType.UPDATED_TIME), "2026-11-26T10:00:00.000Z", peopleById),
		).toBeNull();
	});
});

describe("toXlsxDate", () => {
	it("turns a date into a date cell without shifting the day", () => {
		expect(toXlsxDate("2026-11-26")).toEqual({
			value: new Date(Date.UTC(2026, 10, 26)),
			type: Date,
			format: "yyyy-mm-dd",
		});
	});

	it("keeps the time when there is one", () => {
		expect(toXlsxDate("2026-11-26T09:30:00.000Z")).toEqual({
			value: new Date(Date.UTC(2026, 10, 26, 9, 30)),
			type: Date,
			format: "yyyy-mm-dd hh:mm",
		});
	});

	it("leaves invalid dates empty", () => {
		expect(toXlsxDate("soon")).toBeNull();
		expect(toXlsxDate(undefined)).toBeNull();
	});
});

describe("buildXlsxSheet", () => {
	const name = property("Name", PropertyType.TITLE);
	const due = property("Due", PropertyType.DATE);

	it("adds an end column right after a date column when a row has an end date", () => {
		const sheet = buildXlsxSheet(
			[name, due],
			[
				row("r1", { Name: "Việc 1", Due: { start: "2026-11-01", end: "2026-11-05" } }),
				row("r2", { Name: "Việc 2", Due: { start: "2026-11-10" } }),
			],
			people,
		);

		expect(sheet[0]).toEqual([
			{ value: "Name", fontWeight: "bold" },
			{ value: "Due", fontWeight: "bold" },
			{ value: "Due (end)", fontWeight: "bold" },
		]);
		expect(sheet[1]).toEqual(["Việc 1", toXlsxDate("2026-11-01"), toXlsxDate("2026-11-05")]);
		expect(sheet[2]).toEqual(["Việc 2", toXlsxDate("2026-11-10"), null]);
	});

	it("has no end column when no row has an end date", () => {
		const sheet = buildXlsxSheet([due], [row("r1", { Due: { start: "2026-11-01" } })], people);

		expect(sheet[0]).toEqual([{ value: "Due", fontWeight: "bold" }]);
	});

	it("writes only the header when there are no rows", () => {
		expect(buildXlsxSheet([name], [], people)).toEqual([[{ value: "Name", fontWeight: "bold" }]]);
	});
});

describe("getXlsxFileName", () => {
	it("uses the same name as the CSV export with an xlsx extension", () => {
		expect(getXlsxFileName("Release: Tasks", "Sprint/1")).toBe("Release Tasks - Sprint1.xlsx");
	});
});
