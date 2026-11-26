"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useDatabasePeople } from "@/entities/database/model/database.queries";
import {
	PropertyType,
	type Database,
	type DatabaseRow,
	type DatabaseView,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";
import { downloadTextFile } from "@/shared/lib/download-text-file";

import { buildCsv, getCsvFileName } from "../lib/build-csv";
import { buildXlsxSheet, getXlsxFileName } from "../lib/build-xlsx";
import { getVisibleProperties } from "../lib/view-properties";
import { MenuItem } from "./menu-item";

interface DatabaseViewExportMenuItemProps {
	database: Database;
	view: DatabaseView;
	viewDetail: DatabaseViewDetail;
	rows: DatabaseRow[];
}

export function DatabaseViewExportMenuItem({
	database,
	view,
	viewDetail,
	rows,
}: DatabaseViewExportMenuItemProps) {
	const [isExportingXlsx, setIsExportingXlsx] = useState(false);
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

	const exportXlsx = async () => {
		setIsExportingXlsx(true);
		try {
			const { default: writeXlsxFile } = await import("write-excel-file/browser");
			await writeXlsxFile(buildXlsxSheet(properties, rows, peopleQuery.data ?? []), {
				stickyRowsCount: 1,
			}).toFile(getXlsxFileName(database.name, view.name));
		} catch {
			toast.error("Couldn't export to Excel");
		} finally {
			setIsExportingXlsx(false);
		}
	};

	return (
		<>
			<MenuItem
				icon={Download}
				disabled={waitingForPeople}
				onClick={exportCsv}
			>
				Export CSV
			</MenuItem>
			<MenuItem
				icon={FileSpreadsheet}
				disabled={waitingForPeople || isExportingXlsx}
				onClick={() => void exportXlsx()}
			>
				Export Excel
			</MenuItem>
		</>
	);
}
