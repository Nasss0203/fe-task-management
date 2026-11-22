"use client";

import { Download } from "lucide-react";

import { useDatabasePeople } from "@/entities/database/model/database.queries";
import {
	PropertyType,
	type Database,
	type DatabaseRow,
	type DatabaseView,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";

import { buildCsv, getCsvFileName } from "../lib/build-csv";
import { getVisibleProperties } from "../lib/view-properties";
import { MenuItem } from "./menu-item";

interface DatabaseViewExportMenuItemProps {
	database: Database;
	view: DatabaseView;
	viewDetail: DatabaseViewDetail;
	rows: DatabaseRow[];
}

function downloadTextFile(content: string, fileName: string, type: string) {
	const url = URL.createObjectURL(new Blob([content], { type }));
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	link.click();
	URL.revokeObjectURL(url);
}

export function DatabaseViewExportMenuItem({
	database,
	view,
	viewDetail,
	rows,
}: DatabaseViewExportMenuItemProps) {
	const properties = getVisibleProperties(database, viewDetail);
	const hasPersonColumn = properties.some(
		(property) => property.type === PropertyType.PERSON,
	);
	const peopleQuery = useDatabasePeople(database.id, undefined, hasPersonColumn);
	const waitingForPeople = hasPersonColumn && peopleQuery.isLoading;

	const exportCsv = () => {
		downloadTextFile(
			buildCsv(properties, rows, peopleQuery.data ?? []),
			getCsvFileName(database.name, view.name),
			"text/csv;charset=utf-8",
		);
	};

	return (
		<MenuItem
			icon={Download}
			disabled={waitingForPeople}
			onClick={exportCsv}
		>
			Export CSV
		</MenuItem>
	);
}
