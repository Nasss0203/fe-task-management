import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	DatabaseViewType,
	PropertyType,
	type Database,
	type DatabaseProperty,
	type DatabaseRow,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";
import { DatabaseViewExportMenuItem } from "@/widgets/database-view/ui/database-view-export-menu-item";

let peopleLoading = false;

vi.mock("@/entities/database/model/database.queries", () => ({
	useDatabasePeople: () => ({
		data: peopleLoading
			? undefined
			: [{ user_id: "u1", full_name: "Nguyễn Văn A", avatar_url: null }],
		isLoading: peopleLoading,
	}),
}));

const property = (
	id: string,
	type: PropertyType,
	position: string,
	isHideable = true,
): DatabaseProperty => ({
	id,
	name: id,
	type,
	isDefault: false,
	isHideable,
	position,
	options: [],
});

const database: Database = {
	id: "db",
	pageId: "page",
	name: "Release Tasks",
	properties: [
		property("Name", PropertyType.TITLE, "0", false),
		property("Owner", PropertyType.PERSON, "1"),
		property("Secret", PropertyType.TEXT, "2"),
	],
};

const viewDetail: DatabaseViewDetail = {
	id: "view",
	databaseId: "db",
	name: "Sprint",
	type: DatabaseViewType.BOARD,
	position: "0",
	properties: [
		{ id: "vp1", propertyId: "Owner", position: "1", visible: true, width: null },
		{ id: "vp2", propertyId: "Secret", position: "2", visible: false, width: null },
	],
};

const rows: DatabaseRow[] = [
	{
		id: "r1",
		databaseId: "db",
		values: [
			{ id: "v1", propertyId: "Name", value: "Việc 1" },
			{ id: "v2", propertyId: "Owner", value: ["u1"] },
			{ id: "v3", propertyId: "Secret", value: "hidden" },
		],
	},
];

describe("DatabaseViewExportMenuItem", () => {
	let blobs: Blob[];
	let fileNames: string[];

	beforeEach(() => {
		peopleLoading = false;
		blobs = [];
		fileNames = [];
		URL.createObjectURL = vi.fn((blob: Blob) => {
			blobs.push(blob);
			return "blob:csv";
		});
		URL.revokeObjectURL = vi.fn();
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			fileNames.push(this.download);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("downloads the visible columns of the view with people by name", async () => {
		render(
			<DatabaseViewExportMenuItem
				database={database}
				view={viewDetail}
				viewDetail={viewDetail}
				rows={rows}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));

		expect(fileNames).toEqual(["Release Tasks - Sprint.csv"]);
		expect(blobs[0].type).toBe("text/csv;charset=utf-8");
		const bytes = new Uint8Array(await blobs[0].arrayBuffer());
		expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
		expect(new TextDecoder().decode(bytes.slice(3))).toBe("Name,Owner\r\nViệc 1,Nguyễn Văn A");
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:csv");
	});

	it("waits for people to load before exporting a person column", () => {
		peopleLoading = true;
		render(
			<DatabaseViewExportMenuItem
				database={database}
				view={viewDetail}
				viewDetail={viewDetail}
				rows={rows}
			/>,
		);

		expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
	});
});
