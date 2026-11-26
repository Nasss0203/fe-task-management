import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	type DatabaseView,
	DatabaseViewType,
} from "@/entities/database/model/database.types";
import { DatabaseViewTab } from "@/widgets/database-view/ui/database-view-tab";

const duplicateMutate = vi.fn();

vi.mock("@/entities/database/model/database.mutations", () => ({
	useRenameDatabaseView: () => ({ mutate: vi.fn(), isPending: false }),
	useDeleteDatabaseView: () => ({ mutate: vi.fn(), isPending: false }),
	useDuplicateDatabaseView: () => ({ mutate: duplicateMutate, isPending: false }),
}));

const view: DatabaseView = {
	id: "view-1",
	databaseId: "db-1",
	name: "By status",
	type: DatabaseViewType.BOARD,
	position: "0",
};

const copy: DatabaseView = { ...view, id: "view-2", name: "By status (copy)", position: "1" };

const openMenu = async () => {
	const [, trigger] = screen.getAllByRole("button");
	await userEvent.click(trigger);
};

describe("DatabaseViewTab", () => {
	beforeEach(() => {
		duplicateMutate.mockReset();
	});

	it("duplicates the view and selects the copy", async () => {
		duplicateMutate.mockImplementation((_viewId: string, options: { onSuccess: (view: DatabaseView) => void }) =>
			options.onSuccess(copy),
		);
		const onDuplicated = vi.fn();
		render(
			<DatabaseViewTab databaseId='db-1' view={view} active onSelect={vi.fn()} onDuplicated={onDuplicated} />,
		);

		await openMenu();
		await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));

		expect(duplicateMutate).toHaveBeenCalledWith("view-1", expect.anything());
		expect(onDuplicated).toHaveBeenCalledWith(copy);
		expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
	});

	it("has no view menu when read only", () => {
		render(<DatabaseViewTab databaseId='db-1' view={view} active onSelect={vi.fn()} readOnly />);

		expect(screen.getAllByRole("button")).toHaveLength(1);
		expect(screen.queryByText("Duplicate")).toBeNull();
	});
});
