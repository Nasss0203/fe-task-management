import { describe, expect, it } from "vitest";

import {
	addColumn,
	addRow,
	changeCells,
	colorCells,
	copyCells,
	getCellStyle,
	getLineRange,
	getSharedColor,
	getTableLayout,
	getWholeTable,
	isInRange,
	moveLine,
	readSimpleTable,
	removeLine,
	setColumnWidth,
	type SimpleTable,
	toTableContent,
} from "@/entities/page-block/lib/simple-table";

const texts = (table: SimpleTable) => table.rows.map((row) => row.cells.map((cell) => cell.text).join(" "));
const colors = (table: SimpleTable) => table.rows.map((row) => row.cells.map((cell) => cell.background_color ?? "-").join(" "));
const at = (row: number, column: number) => ({ row, column });
const table = () =>
	readSimpleTable({
		rows: ["a1 a2 a3", "b1 b2 b3", "c1 c2 c3"].map((row, index) => ({
			id: `r${index}`,
			cells: row.split(" ").map((text) => ({ id: text, text })),
		})),
		hasHeaderRow: true,
		columnWidths: [100, null, 300],
	});

describe("simple table", () => {
	it("reads an old table and saves it back without new keys", () => {
		const content = { rows: [{ id: "r", cells: [{ id: "c", text: "x" }] }], hasHeaderRow: true, hasHeaderColumn: false };
		expect(toTableContent(readSimpleTable(content))).toEqual(content);
		expect(getTableLayout(readSimpleTable(content))).toEqual({ isFixed: false, style: undefined });
	});

	it("survives broken content and ignores invalid widths and colors", () => {
		for (const content of [null, undefined, "x", [], { rows: 3 }, { rows: [null, { cells: 1 }] }]) {
			expect(() => readSimpleTable(content)).not.toThrow();
		}
		const broken = readSimpleTable({ rows: [{ cells: [{ text: 1, background_color: "red;" }, null, {}] }], columnWidths: [5, 1201, "90"] });
		expect(broken.columnWidths).toEqual([null, null, null]);
		expect(texts(broken)).toEqual(["  "]);
		expect(getCellStyle(broken.rows[0].cells[0])).toEqual({});
	});

	it("moves a column together with its colors and width", () => {
		const colored = colorCells(table(), getLineRange(table(), "column", 2), "background_color", "red");
		const moved = moveLine(colored, "column", 2, 0);
		expect(texts(moved)).toEqual(["a3 a1 a2", "b3 b1 b2", "c3 c1 c2"]);
		expect(colors(moved)).toEqual(["red - -", "red - -", "red - -"]);
		expect(moved.columnWidths).toEqual([300, 100, null]);
	});

	it("moves a row together with its colors and leaves the widths", () => {
		const colored = colorCells(table(), getLineRange(table(), "row", 2), "background_color", "blue");
		const moved = moveLine(colored, "row", 2, 0);
		expect(texts(moved)).toEqual(["c1 c2 c3", "a1 a2 a3", "b1 b2 b3"]);
		expect(colors(moved)).toEqual(["blue blue blue", "- - -", "- - -"]);
		expect(moved.columnWidths).toEqual([100, null, 300]);
	});

	it("removes a column with its width and a row alone", () => {
		expect(removeLine(table(), "column", 0).columnWidths).toEqual([null, 300]);
		expect(texts(removeLine(table(), "column", 0))).toEqual(["a2 a3", "b2 b3", "c2 c3"]);
		expect(texts(removeLine(table(), "row", 1))).toEqual(["a1 a2 a3", "c1 c2 c3"]);
		expect(removeLine(table(), "row", 1).columnWidths).toEqual([100, null, 300]);
	});

	it("lets the last color win where a row and a column cross, and Default removes it", () => {
		const row = colorCells(table(), getLineRange(table(), "row", 1), "background_color", "green");
		const both = colorCells(row, getLineRange(row, "column", 1), "background_color", "#1a7f5a");
		expect(colors(both)).toEqual(["- #1a7f5a -", "green #1a7f5a green", "- #1a7f5a -"]);
		const cleared = colorCells(both, getWholeTable(both), "background_color", null);
		expect(toTableContent(cleared)).toEqual(toTableContent(table()));
	});

	it("adds rows and columns without colors", () => {
		const colored = colorCells(table(), getWholeTable(table()), "background_color", "pink");
		expect(colors(addRow(colored)).at(-1)).toBe("- - -");
		const wider = addColumn(colored);
		expect(colors(wider)[0]).toBe("pink pink pink -");
		expect(wider.columnWidths).toEqual([100, null, 300, null]);
	});

	it("covers the same cells whichever way the range was swept", () => {
		const forward = { from: at(0, 1), to: at(1, 2) };
		for (const range of [forward, { from: forward.to, to: forward.from }, { from: at(0, 2), to: at(1, 1) }]) {
			expect(copyCells(table(), range)).toBe("a2\ta3\nb2\tb3");
			expect(isInRange(range, 2, 2)).toBe(false);
			expect(isInRange(range, 0, 0)).toBe(false);
		}
	});

	it("quotes copied text that would break the grid", () => {
		const range = { from: at(0, 0), to: at(0, 1) };
		const multiline = changeCells(table(), { from: at(0, 0), to: at(0, 0) }, (cell) => ({ ...cell, text: 'say "hi"\nnow' }));
		expect(copyCells(multiline, range)).toBe('"say ""hi""\nnow"\ta2');
	});

	it("knows the color a range shares, and when it is mixed", () => {
		const row = getLineRange(table(), "row", 0);
		const colored = colorCells(table(), row, "text_color", "red");
		expect(getSharedColor(colored, row, "text_color")).toBe("red");
		expect(getSharedColor(colored, getWholeTable(colored), "text_color")).toBeUndefined();
		expect(getSharedColor(table(), row, "text_color")).toBeNull();
	});

	it("keeps text readable on a custom background", () => {
		const cell = { id: "c", text: "", background_color: "#1A3A2A" };
		expect(getCellStyle(cell)).toEqual({ backgroundColor: "#1a3a2a", color: "#ffffff" });
	});

	it("fixes the layout once a column has a width and stops stretching when all have one", () => {
		expect(getTableLayout(table())).toEqual({ isFixed: false, style: { tableLayout: "fixed", minWidth: 560 } });
		expect(getTableLayout(setColumnWidth(table(), 1, 200))).toEqual({ isFixed: true, style: { tableLayout: "fixed", minWidth: 600, width: 600 } });
	});
});
