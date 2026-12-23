import type { CSSProperties } from "react";

import { PageBlockType } from "../model/page-block.types";
import {
	type BlockColor,
	type BlockColorKey,
	getBlockColor,
	getInlineColorStyle,
	setBlockColor,
} from "./block-colors";

export const MIN_TABLE_COLUMN_WIDTH = 80;
export const MAX_TABLE_COLUMN_WIDTH = 1200;
const AUTO_COLUMN_WIDTH = 160;

export type TableCell = {
	id: string;
	text: string;
	text_color?: unknown;
	background_color?: unknown;
};

export type TableRow = { id: string; cells: TableCell[] };

export type SimpleTable = {
	rows: TableRow[];
	hasHeaderRow: boolean;
	hasHeaderColumn: boolean;
	columnWidths: (number | null)[];
};

export type TablePosition = { row: number; column: number };
export type TableRange = { from: TablePosition; to: TablePosition };
export type TableAxis = "row" | "column";

const createCell = (): TableCell => ({ id: crypto.randomUUID(), text: "" });

const createRow = (columnCount: number): TableRow => ({
	id: crypto.randomUUID(),
	cells: Array.from({ length: columnCount }, createCell),
});

export const getColumnCount = (table: SimpleTable) =>
	Math.max(0, ...table.rows.map((row) => row.cells.length));

function readWidth(value: unknown): number | null {
	return Number.isInteger(value) &&
		(value as number) >= MIN_TABLE_COLUMN_WIDTH &&
		(value as number) <= MAX_TABLE_COLUMN_WIDTH
		? (value as number)
		: null;
}

function readRow(value: unknown, rowIndex: number): TableRow {
	const row = (value ?? {}) as Partial<TableRow>;
	const cells: Partial<TableCell>[] = Array.isArray(row.cells) ? row.cells : [];
	return {
		...row,
		id: row.id ?? `row-${rowIndex}`,
		cells: cells.map((cell, columnIndex) => ({
			...cell,
			id: cell?.id ?? `cell-${rowIndex}-${columnIndex}`,
			text: typeof cell?.text === "string" ? cell.text : "",
		})),
	};
}

export function readSimpleTable(content: unknown): SimpleTable {
	const value = (content ?? {}) as Record<string, unknown>;
	const widths = Array.isArray(value.columnWidths) ? value.columnWidths : [];
	const table: SimpleTable = {
		rows: Array.isArray(value.rows) ? value.rows.map(readRow) : [],
		hasHeaderRow: value.hasHeaderRow === true,
		hasHeaderColumn: value.hasHeaderColumn === true,
		columnWidths: [],
	};
	return {
		...table,
		columnWidths: Array.from({ length: getColumnCount(table) }, (_, index) =>
			readWidth(widths[index]),
		),
	};
}

export function toTableContent({
	columnWidths,
	...table
}: SimpleTable): Record<string, unknown> {
	return columnWidths.some((width) => width !== null)
		? { ...table, columnWidths }
		: table;
}

export const createSimpleTable = (): SimpleTable => ({
	rows: [createRow(2), createRow(2)],
	hasHeaderRow: false,
	hasHeaderColumn: false,
	columnWidths: [null, null],
});

export const addRow = (table: SimpleTable): SimpleTable => ({
	...table,
	rows: [...table.rows, createRow(getColumnCount(table))],
});

export const addColumn = (table: SimpleTable): SimpleTable => ({
	...table,
	rows: table.rows.map((row) => ({
		...row,
		cells: [...row.cells, createCell()],
	})),
	columnWidths: [...table.columnWidths, null],
});

const without = <Item>(items: Item[], index: number) =>
	items.filter((_, position) => position !== index);

function move<Item>(items: Item[], from: number, to: number): Item[] {
	const rest = without(items, from);
	return [...rest.slice(0, to), items[from], ...rest.slice(to)];
}

function changeOrder(
	table: SimpleTable,
	axis: TableAxis,
	change: <Item>(items: Item[]) => Item[],
): SimpleTable {
	return axis === "row"
		? { ...table, rows: change(table.rows) }
		: {
				...table,
				rows: table.rows.map((row) => ({ ...row, cells: change(row.cells) })),
				columnWidths: change(table.columnWidths),
			};
}

export const moveLine = (
	table: SimpleTable,
	axis: TableAxis,
	from: number,
	to: number,
) => changeOrder(table, axis, (items) => move(items, from, to));

export const removeLine = (
	table: SimpleTable,
	axis: TableAxis,
	index: number,
) => changeOrder(table, axis, (items) => without(items, index));

export const setColumnWidth = (
	table: SimpleTable,
	column: number,
	width: number | null,
): SimpleTable => ({
	...table,
	columnWidths: table.columnWidths.map((current, index) =>
		index === column ? width : current,
	),
});

export function isInRange(
	{ from, to }: TableRange,
	row: number,
	column: number,
): boolean {
	return (
		row >= Math.min(from.row, to.row) &&
		row <= Math.max(from.row, to.row) &&
		column >= Math.min(from.column, to.column) &&
		column <= Math.max(from.column, to.column)
	);
}

export const getWholeTable = (table: SimpleTable): TableRange => ({
	from: { row: 0, column: 0 },
	to: { row: table.rows.length - 1, column: getColumnCount(table) - 1 },
});

export function getLineRange(
	table: SimpleTable,
	axis: TableAxis,
	index: number,
): TableRange {
	const { from, to } = getWholeTable(table);
	return { from: { ...from, [axis]: index }, to: { ...to, [axis]: index } };
}

export const changeCells = (
	table: SimpleTable,
	range: TableRange,
	change: (cell: TableCell) => TableCell,
): SimpleTable => ({
	...table,
	rows: table.rows.map((row, rowIndex) => ({
		...row,
		cells: row.cells.map((cell, columnIndex) =>
			isInRange(range, rowIndex, columnIndex) ? change(cell) : cell,
		),
	})),
});

export const colorCells = (
	table: SimpleTable,
	range: TableRange,
	key: BlockColorKey,
	color: BlockColor | null,
) =>
	changeCells(
		table,
		range,
		(cell) =>
			setBlockColor(
				{ type: PageBlockType.TABLE_SIMPLE, style_config: cell },
				key,
				color,
			) as TableCell,
	);

const getCells = (table: SimpleTable, range: TableRange) =>
	table.rows
		.map((row, rowIndex) =>
			row.cells.filter((_, columnIndex) =>
				isInRange(range, rowIndex, columnIndex),
			),
		)
		.filter((cells) => cells.length > 0);

export function getSharedColor(
	table: SimpleTable,
	range: TableRange,
	key: BlockColorKey,
): BlockColor | null | undefined {
	const colors = new Set(
		getCells(table, range)
			.flat()
			.map((cell) => getBlockColor(cell, key)),
	);
	return colors.size === 1 ? [...colors][0] : undefined;
}

const toClipboardCell = (text: string) =>
	/[\t\r\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

export const copyCells = (table: SimpleTable, range: TableRange) =>
	getCells(table, range)
		.map((cells) => cells.map((cell) => toClipboardCell(cell.text)).join("\t"))
		.join("\n");

export const getCellStyle = (cell: TableCell): CSSProperties =>
	getInlineColorStyle({
		text_color: getBlockColor(cell, "text_color") ?? undefined,
		background_color: getBlockColor(cell, "background_color") ?? undefined,
	});

export function getTableLayout({ columnWidths }: SimpleTable): {
	isFixed: boolean;
	style: CSSProperties | undefined;
} {
	if (columnWidths.every((width) => width === null)) {
		return { isFixed: false, style: undefined };
	}
	const isFixed = columnWidths.every((width) => width !== null);
	const total = columnWidths.reduce<number>(
		(sum, width) => sum + (width ?? AUTO_COLUMN_WIDTH),
		0,
	);
	return {
		isFixed,
		style: {
			tableLayout: "fixed",
			minWidth: total,
			...(isFixed && { width: total }),
		},
	};
}
