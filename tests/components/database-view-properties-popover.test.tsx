import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
	type DatabaseProperty,
	type DatabaseView,
	DatabaseViewType,
	PropertyType,
} from "@/entities/database/model/database.types";
import { DatabaseViewPropertiesPopover } from "@/widgets/database-view/ui/database-view-properties-popover";
import { MenuItem } from "@/widgets/database-view/ui/menu-item";

vi.mock("@/entities/database/model/database.mutations", () => ({
	useRenameDatabaseView: () => ({ mutate: vi.fn() }),
	useSetViewPropertyVisibility: () => ({ mutate: vi.fn(), isPending: false }),
}));

const view: DatabaseView = {
	id: "view-1",
	databaseId: "db-1",
	name: "Calendar",
	type: DatabaseViewType.CALENDAR,
	position: "a",
};

const properties: DatabaseProperty[] = [
	{
		id: "prop-1",
		name: "Name",
		type: PropertyType.TITLE,
		isDefault: true,
		isHideable: false,
		position: "a",
		options: [],
	},
];

const renderPopover = () => {
	const onImport = vi.fn();
	render(
		<DatabaseViewPropertiesPopover
			databaseId='db-1'
			view={view}
			properties={properties}
			viewProperties={[]}
			actions={
				<>
					<MenuItem>Export CSV</MenuItem>
					<MenuItem onClick={onImport}>Import CSV</MenuItem>
				</>
			}
		/>,
	);
	return { onImport };
};

describe("DatabaseViewPropertiesPopover", () => {
	it("keeps the main page for view settings and moves CSV actions to Import / Export", async () => {
		const { onImport } = renderPopover();

		await userEvent.click(screen.getByRole("button", { name: "View settings" }));

		expect(screen.getByRole("button", { name: /Property visibility/ })).toBeTruthy();
		expect(screen.getByRole("button", { name: /Edit properties/ })).toBeTruthy();
		expect(screen.queryByText("Export CSV")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: /Import \/ Export/ }));

		expect(screen.getByText("Export CSV")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Back" }));
		expect(screen.queryByText("Export CSV")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: /Import \/ Export/ }));
		await userEvent.click(screen.getByRole("button", { name: "Import CSV" }));

		expect(onImport).toHaveBeenCalledTimes(1);
		expect(screen.queryByRole("button", { name: /Property visibility/ })).toBeNull();
	});

	it("hides Import / Export when the view has no actions", async () => {
		render(
			<DatabaseViewPropertiesPopover
				databaseId='db-1'
				view={view}
				properties={properties}
				viewProperties={[]}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "View settings" }));

		expect(screen.queryByRole("button", { name: /Import \/ Export/ })).toBeNull();
	});
});
