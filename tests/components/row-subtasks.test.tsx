import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createEvent, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { databaseApi } from "@/entities/database/api/database.api";
import {
	PropertyType,
	type Database,
	type DatabaseRow,
} from "@/entities/database/model/database.types";
import { RowSubtasks } from "@/widgets/database-view/ui/row-subtasks";
import { renderWithIntl } from "../utils/render-with-intl";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: toastError } }));

const database = {
	id: "db-1",
	pageId: "page-1",
	name: "Tasks",
	properties: [{ id: "title", type: PropertyType.TITLE, options: [] }],
} as unknown as Database;

const row = (id: string, title: string, parentRowId: string | null = null) =>
	({
		id,
		databaseId: "db-1",
		parentRowId,
		values: [{ id: `${id}-t`, propertyId: "title", value: title }],
	}) as DatabaseRow;

const parent = row("parent", "Release");

function setup({ readOnly = false, allRows = [parent] } = {}) {
	renderWithIntl(
		<QueryClientProvider client={new QueryClient()}>
			<RowSubtasks
				database={database}
				row={parent}
				allRows={allRows}
				readOnly={readOnly}
			/>
		</QueryClientProvider>,
	);
	return userEvent.setup();
}

const input = () => screen.getByPlaceholderText("Add sub-task");
const addButton = () => screen.queryByRole("button", { name: "Add sub-task" });

beforeEach(() => {
	vi.restoreAllMocks();
	toastError.mockReset();
	vi.spyOn(databaseApi, "createRow").mockImplementation(async () =>
		row("new", "", "parent"),
	);
	vi.spyOn(databaseApi, "setRowValue").mockResolvedValue({} as never);
});

describe("RowSubtasks quick add", () => {
	it.each([
		["the button", (user: ReturnType<typeof userEvent.setup>) => user.click(addButton()!)],
		["Enter", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Enter}")],
	])("adds one trimmed sub-task with %s and keeps the box focused", async (_name, send) => {
		const user = setup();
		await user.type(input(), "  Buy milk ");
		await send(user);

		await waitFor(() =>
			expect(databaseApi.setRowValue).toHaveBeenCalledWith("new", "title", "Buy milk"),
		);
		expect(databaseApi.createRow).toHaveBeenCalledTimes(1);
		expect(databaseApi.createRow).toHaveBeenCalledWith("db-1", "parent");
		expect(input()).toHaveValue("");
		expect(input()).toHaveFocus();
		expect(addButton()).not.toBeInTheDocument();
	});

	it("takes the next sub-task without tapping the box again", async () => {
		const user = setup();
		await user.type(input(), "First");
		await user.click(addButton()!);
		await user.keyboard("Second");
		await user.click(addButton()!);

		await waitFor(() =>
			expect(databaseApi.setRowValue).toHaveBeenCalledWith("new", "title", "Second"),
		);
		expect(databaseApi.createRow).toHaveBeenCalledTimes(2);
	});

	it("offers no button and adds nothing for blank text", async () => {
		const user = setup();
		expect(addButton()).not.toBeInTheDocument();
		await user.type(input(), "   {Enter}");

		expect(addButton()).not.toBeInTheDocument();
		expect(databaseApi.createRow).not.toHaveBeenCalled();
	});

	it("puts the text back when adding fails", async () => {
		vi.mocked(databaseApi.createRow).mockRejectedValue(new Error("offline"));
		const user = setup();
		await user.type(input(), "Buy milk");
		await user.click(addButton()!);

		await waitFor(() => expect(input()).toHaveValue("Buy milk"));
		expect(toastError).toHaveBeenCalledWith("Couldn't add row");
	});

	it("keeps newer text when an earlier add fails", async () => {
		let fail = () => {};
		vi.mocked(databaseApi.createRow).mockReturnValue(
			new Promise((_resolve, reject) => {
				fail = () => reject(new Error("offline"));
			}),
		);
		const user = setup();
		await user.type(input(), "First{Enter}");
		await user.keyboard("Second");
		fail();

		await waitFor(() => expect(toastError).toHaveBeenCalled());
		expect(input()).toHaveValue("Second");
	});

	it("leaves Enter to the input method while composing", () => {
		setup();
		const composing = createEvent.keyDown(input(), { key: "Enter", isComposing: true });
		fireEvent(input(), composing);
		const plain = createEvent.keyDown(input(), { key: "Enter" });
		fireEvent(input(), plain);

		expect(composing.defaultPrevented).toBe(true);
		expect(plain.defaultPrevented).toBe(false);
	});

	it("shows sub-tasks without the add box to a viewer", () => {
		setup({ readOnly: true, allRows: [parent, row("child", "Smoke test", "parent")] });

		expect(screen.getByText("Smoke test")).toBeInTheDocument();
		expect(screen.queryByPlaceholderText("Add sub-task")).not.toBeInTheDocument();
		expect(addButton()).not.toBeInTheDocument();
	});
});
