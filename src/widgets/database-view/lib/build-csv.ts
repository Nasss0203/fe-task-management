import {
	PropertyType,
	type DatabasePerson,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";

import { getRowValueMap } from "./view-properties";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;
const INVALID_FILE_NAME_CHARS = /[/\\:*?"<>|]/g;

function formatDateText(raw: unknown): string {
	if (typeof raw !== "string" || raw.length < 10) return "";
	const day = raw.slice(0, 10);
	const time = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/.exec(raw)?.[1];
	return time ? `${day} ${time}` : day;
}

export function optionNames(property: DatabaseProperty, ids: unknown[]): string {
	const nameById = new Map(property.options.map((option) => [option.id, option.name]));
	return ids
		.map((id) => (typeof id === "string" ? nameById.get(id) : undefined))
		.filter((name): name is string => Boolean(name))
		.join(", ");
}

export function personNames(
	value: unknown,
	peopleById: ReadonlyMap<string, DatabasePerson>,
): string {
	return Array.isArray(value)
		? value
				.map((id) => (typeof id === "string" ? peopleById.get(id)?.full_name : undefined))
				.filter((name): name is string => Boolean(name))
				.join(", ")
		: "";
}

export function formatCellForCsv(
	property: DatabaseProperty,
	value: unknown,
	peopleById: ReadonlyMap<string, DatabasePerson>,
): string {
	if (value === null || value === undefined) return "";

	switch (property.type) {
		case PropertyType.SELECT:
		case PropertyType.STATUS:
			return optionNames(property, [value]);

		case PropertyType.MULTI_SELECT:
			return Array.isArray(value) ? optionNames(property, value) : "";

		case PropertyType.CHECKBOX:
			return value === true ? "TRUE" : "FALSE";

		case PropertyType.DATE: {
			if (typeof value !== "object" || !("start" in value)) return "";
			const { start, end } = value as { start?: unknown; end?: unknown };
			const startText = formatDateText(start);
			const endText = formatDateText(end);
			return startText && endText ? `${startText} → ${endText}` : startText;
		}

		case PropertyType.PERSON:
			return personNames(value, peopleById);

		case PropertyType.FILE:
		case PropertyType.CREATED_TIME:
		case PropertyType.UPDATED_TIME:
		case PropertyType.CREATED_BY:
			return "";

		default:
			return typeof value === "string" || typeof value === "number"
				? String(value)
				: "";
	}
}

export function escapeCsvCell(text: string): string {
	const safe = FORMULA_PREFIX.test(text) ? `'${text}` : text;
	return NEEDS_QUOTES.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildCsv(
	properties: DatabaseProperty[],
	rows: DatabaseRow[],
	people: DatabasePerson[],
): string {
	const peopleById = new Map(people.map((person) => [person.user_id, person]));
	const header = properties.map((property) => escapeCsvCell(property.name));
	const lines = rows.map((row) => {
		const values = getRowValueMap(row);
		return properties
			.map((property) =>
				escapeCsvCell(formatCellForCsv(property, values.get(property.id), peopleById)),
			)
			.join(",");
	});

	return `﻿${[header.join(","), ...lines].join("\r\n")}`;
}

export function getCsvFileName(databaseName: string, viewName: string): string {
	const base = `${databaseName.trim() || "Untitled database"} - ${viewName.trim() || "View"}`;
	return `${base.replace(INVALID_FILE_NAME_CHARS, "").trim()}.csv`;
}
