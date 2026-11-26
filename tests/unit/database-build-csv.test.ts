import { describe, expect, it } from "vitest";

import {
	PropertyType,
	type DatabasePerson,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";
import {
	buildCsv,
	escapeCsvCell,
	formatCellForCsv,
	getCsvFileName,
} from "@/widgets/database-view/lib/build-csv";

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
	{ user_id: "u2", full_name: "Trần Thị B", avatar_url: null },
];
const peopleById = new Map(people.map((person) => [person.user_id, person]));

const options = [
	{ id: "todo", name: "Todo", color: null, position: "0" },
	{ id: "done", name: "Done", color: null, position: "1" },
];

describe("formatCellForCsv", () => {
	it("shows option names for select, status and multi-select", () => {
		expect(formatCellForCsv(property("s", PropertyType.SELECT, options), "done", peopleById)).toBe("Done");
		expect(formatCellForCsv(property("s", PropertyType.STATUS, options), "todo", peopleById)).toBe("Todo");
		expect(
			formatCellForCsv(property("m", PropertyType.MULTI_SELECT, options), ["todo", "done"], peopleById),
		).toBe("Todo, Done");
	});

	it("leaves a deleted option or an unknown person empty", () => {
		expect(formatCellForCsv(property("s", PropertyType.SELECT, options), "gone", peopleById)).toBe("");
		expect(formatCellForCsv(property("p", PropertyType.PERSON), ["missing"], peopleById)).toBe("");
	});

	it("shows people by full name", () => {
		expect(formatCellForCsv(property("p", PropertyType.PERSON), ["u1", "u2"], peopleById)).toBe(
			"Nguyễn Văn A, Trần Thị B",
		);
	});

	it("formats dates with and without time and with an end", () => {
		const date = property("d", PropertyType.DATE);
		expect(formatCellForCsv(date, { start: "2026-11-21" }, peopleById)).toBe("2026-11-21");
		expect(
			formatCellForCsv(date, { start: "2026-11-21T09:30", timeZone: "Asia/Ho_Chi_Minh" }, peopleById),
		).toBe("2026-11-21 09:30");
		expect(
			formatCellForCsv(date, { start: "2026-11-21", end: "2026-11-23" }, peopleById),
		).toBe("2026-11-21 → 2026-11-23");
	});

	it("writes checkboxes as TRUE or FALSE and keeps numbers", () => {
		const checkbox = property("c", PropertyType.CHECKBOX);
		expect(formatCellForCsv(checkbox, true, peopleById)).toBe("TRUE");
		expect(formatCellForCsv(checkbox, false, peopleById)).toBe("FALSE");
		expect(formatCellForCsv(property("n", PropertyType.NUMBER), 12.5, peopleById)).toBe("12.5");
	});

	it("leaves file and read-only system columns empty", () => {
		expect(formatCellForCsv(property("f", PropertyType.FILE), ["attachment-id"], peopleById)).toBe("");
		expect(formatCellForCsv(property("t", PropertyType.CREATED_TIME), "2026-11-21", peopleById)).toBe("");
		expect(formatCellForCsv(property("b", PropertyType.CREATED_BY), "u1", peopleById)).toBe("");
	});
});

describe("escapeCsvCell", () => {
	it("quotes commas, quotes and line breaks", () => {
		expect(escapeCsvCell("a,b")).toBe('"a,b"');
		expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
		expect(escapeCsvCell("line 1\nline 2")).toBe('"line 1\nline 2"');
		expect(escapeCsvCell("plain")).toBe("plain");
	});

	it("neutralises cells that a spreadsheet would run as a formula", () => {
		expect(escapeCsvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
		expect(escapeCsvCell("+1")).toBe("'+1");
		expect(escapeCsvCell("-2")).toBe("'-2");
		expect(escapeCsvCell("@sum")).toBe("'@sum");
	});
});

describe("buildCsv", () => {
	const title = property("Name", PropertyType.TITLE);
	const status = property("Status", PropertyType.STATUS, options);

	it("starts with a BOM and writes only the header when there are no rows", () => {
		expect(buildCsv([title, status], [], people)).toBe("﻿Name,Status");
	});

	it("writes one line per row in the given column order", () => {
		const csv = buildCsv(
			[status, title],
			[row("r1", { Name: "Việc 1, gấp", Status: "done" }), row("r2", { Name: "Việc 2" })],
			people,
		);

		expect(csv).toBe('﻿Status,Name\r\nDone,"Việc 1, gấp"\r\n,Việc 2');
	});
});

describe("getCsvFileName", () => {
	it("joins database and view names and drops characters files cannot use", () => {
		expect(getCsvFileName("Dự án: Q4/2026", "Bảng")).toBe("Dự án Q42026 - Bảng.csv");
		expect(getCsvFileName("", " ")).toBe("Untitled database - View.csv");
	});
});
