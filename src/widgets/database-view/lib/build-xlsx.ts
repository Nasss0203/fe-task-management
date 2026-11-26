import type { Cell, SheetData } from "write-excel-file/browser";

import {
	PropertyType,
	type DatabasePerson,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";

import { getCsvFileName, optionNames, personNames } from "./build-csv";
import { getRowValueMap } from "./view-properties";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;
const DATE_FORMAT = "yyyy-mm-dd";
const DATE_TIME_FORMAT = "yyyy-mm-dd hh:mm";

type DateRange = { start?: unknown; end?: unknown };

export type XlsxColumn = {
	property: DatabaseProperty;
	part: "value" | "end";
};

function dateRange(value: unknown): DateRange | null {
	return value && typeof value === "object" && "start" in value ? (value as DateRange) : null;
}

export function toXlsxDate(raw: unknown): Cell {
	if (typeof raw !== "string") return null;
	const match = DATE_PATTERN.exec(raw);
	if (!match) return null;
	const [, year, month, day, hour, minute] = match;
	return {
		value: new Date(
			Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour ?? 0), Number(minute ?? 0)),
		),
		type: Date,
		format: hour ? DATE_TIME_FORMAT : DATE_FORMAT,
	};
}

function textCell(text: string): Cell {
	return text ? text : null;
}

export function formatCellForXlsx(
	property: DatabaseProperty,
	value: unknown,
	peopleById: ReadonlyMap<string, DatabasePerson>,
): Cell {
	if (value === null || value === undefined) return null;

	switch (property.type) {
		case PropertyType.NUMBER:
			return typeof value === "number" && Number.isFinite(value) ? value : null;

		case PropertyType.CHECKBOX:
			return value === true;

		case PropertyType.DATE:
			return toXlsxDate(dateRange(value)?.start);

		case PropertyType.SELECT:
		case PropertyType.STATUS:
			return textCell(optionNames(property, [value]));

		case PropertyType.MULTI_SELECT:
			return Array.isArray(value) ? textCell(optionNames(property, value)) : null;

		case PropertyType.PERSON:
			return textCell(personNames(value, peopleById));

		case PropertyType.FILE:
		case PropertyType.CREATED_TIME:
		case PropertyType.UPDATED_TIME:
		case PropertyType.CREATED_BY:
			return null;

		default:
			return typeof value === "string" || typeof value === "number"
				? textCell(String(value))
				: null;
	}
}

export function getXlsxColumns(
	properties: DatabaseProperty[],
	rows: DatabaseRow[],
): XlsxColumn[] {
	return properties.flatMap((property) => {
		const column: XlsxColumn = { property, part: "value" };
		if (property.type !== PropertyType.DATE) return [column];
		const hasEnd = rows.some((row) => {
			const end = dateRange(getRowValueMap(row).get(property.id))?.end;
			return typeof end === "string" && end.length > 0;
		});
		return hasEnd ? [column, { property, part: "end" as const }] : [column];
	});
}

export function buildXlsxSheet(
	properties: DatabaseProperty[],
	rows: DatabaseRow[],
	people: DatabasePerson[],
): SheetData {
	const peopleById = new Map(people.map((person) => [person.user_id, person]));
	const columns = getXlsxColumns(properties, rows);
	const header: Cell[] = columns.map(({ property, part }) => ({
		value: part === "end" ? `${property.name} (end)` : property.name,
		fontWeight: "bold",
	}));
	const lines = rows.map((row) => {
		const values = getRowValueMap(row);
		return columns.map(({ property, part }) => {
			const value = values.get(property.id);
			return part === "end"
				? toXlsxDate(dateRange(value)?.end)
				: formatCellForXlsx(property, value, peopleById);
		});
	});

	return [header, ...lines];
}

export function getXlsxFileName(databaseName: string, viewName: string): string {
	return getCsvFileName(databaseName, viewName).replace(/\.csv$/, ".xlsx");
}
