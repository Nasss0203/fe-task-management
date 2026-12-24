import type { DragEndEvent } from "@dnd-kit/core";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useDatabaseRows } from "@/entities/database/model/database.queries";
import {
	DatabaseViewType,
	PropertyType,
	type Database,
	type DatabaseProperty,
	type DatabaseRow,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";
import { BoardView } from "@/widgets/database-view/ui/board-view";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	toastError: vi.fn(),
	onDragEnd: undefined as ((event: unknown) => void) | undefined,
	onDragStart: undefined as ((event: unknown) => void) | undefined,
	onDragOver: undefined as ((event: unknown) => void) | undefined,
	cardRendered: vi.fn(),
	api: {
		getRows: vi.fn(),
		createRow: vi.fn(),
		setRowValue: vi.fn(),
		clearRowValue: vi.fn(),
		moveRow: vi.fn(),
		addProperty: vi.fn(),
		addPropertyOption: vi.fn(),
	},
}));

vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
	usePathname: () => "/",
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/entities/database/api/database.api", () => ({
	databaseApi: mocks.api,
}));
vi.mock("@/widgets/database-view/ui/row-title", async (importOriginal) => {
	const original =
		await importOriginal<typeof import("@/widgets/database-view/ui/row-title")>();
	return {
		...original,
		RowTitle: (props: ComponentProps<typeof original.RowTitle>) => {
			mocks.cardRendered(props.row.id);
			return <original.RowTitle {...props} />;
		},
	};
});
vi.mock("@dnd-kit/core", async (importOriginal) => {
	const original = await importOriginal<typeof import("@dnd-kit/core")>();
	return {
		...original,
		DndContext: (props: ComponentProps<typeof original.DndContext>) => {
			mocks.onDragEnd = props.onDragEnd as (event: unknown) => void;
			mocks.onDragStart = props.onDragStart as (event: unknown) => void;
			mocks.onDragOver = props.onDragOver as (event: unknown) => void;
			return <original.DndContext {...props} />;
		},
	};
});

const property = (
	id: string,
	type: PropertyType,
	options: [string, string, string][] = [],
): DatabaseProperty => ({
	id,
	name: id[0].toUpperCase() + id.slice(1),
	type,
	isDefault: false,
	isHideable: true,
	position: "1",
	options: options.map(([optionId, name, position]) => ({
		id: optionId,
		name,
		position,
		color: null,
	})),
});

const title = property("title", PropertyType.TITLE);
const status = property("status", PropertyType.STATUS, [
	["done", "Done", "10"],
	["todo", "To do", "1"],
	["doing", "Doing", "2"],
]);
const priority = property("priority", PropertyType.SELECT, [
	["high", "High", "1"],
]);

const database = (properties: DatabaseProperty[]): Database => ({
	id: "db-1",
	pageId: "page-1",
	name: "Tasks",
	properties,
});

const view: DatabaseViewDetail = {
	id: "view-1",
	databaseId: "db-1",
	name: "Board",
	type: DatabaseViewType.BOARD,
	position: "1",
	properties: [],
	sorts: [],
};

const row = (id: string, values: Record<string, unknown>): DatabaseRow => ({
	id,
	databaseId: "db-1",
	values: Object.entries({ title: `Task ${id.toUpperCase()}`, ...values }).map(
		([propertyId, value]) => ({ id: `${id}-${propertyId}`, propertyId, value }),
	),
});

let serverRows: DatabaseRow[];
const onOpenRow = vi.fn();

function Board({
	properties = [title, status, priority],
	viewDetail = view,
	readOnly = false,
}: {
	properties?: DatabaseProperty[];
	viewDetail?: DatabaseViewDetail;
	readOnly?: boolean;
}) {
	const { data = [] } = useDatabaseRows("db-1");
	return (
		<BoardView
			database={database(properties)}
			viewDetail={viewDetail}
			rows={data}
			onOpenRow={onOpenRow}
			readOnly={readOnly}
		/>
	);
}

const column = (name: string) =>
	screen.getByRole("region", { name: `${name} column` });
const cards = (name: string) =>
	within(column(name))
		.queryAllByRole("button", { name: /^Task / })
		.map((card) => card.getAttribute("aria-label"));

async function renderBoard(props: ComponentProps<typeof Board> = {}) {
	const user = userEvent.setup();
	renderWithClient(<Board {...props} />);
	await screen.findByRole("button", { name: "Task A" });
	return user;
}

const drop = (activeId: string, overId: string | null) =>
	act(async () => {
		mocks.onDragEnd?.({
			active: { id: activeId },
			over: overId ? { id: overId } : null,
		} as unknown as DragEndEvent);
	});

beforeEach(() => {
	vi.resetAllMocks();
	serverRows = [
		row("a", { status: "todo" }),
		row("b", { status: "todo" }),
		row("c", { status: "todo" }),
		row("d", { status: "doing", priority: "high" }),
	];
	mocks.api.getRows.mockImplementation(async () => serverRows);
	for (const call of [
		mocks.api.setRowValue,
		mocks.api.clearRowValue,
		mocks.api.moveRow,
	]) {
		call.mockResolvedValue({});
	}
});

describe("grouping cards", () => {
	it("orders Status columns by position and hides an empty No Status column", async () => {
		await renderBoard();
		expect(
			screen.getAllByRole("region").map((item) => item.getAttribute("aria-label")),
		).toEqual(["To do column", "Doing column", "Done column"]);
		expect(cards("To do")).toEqual(["Task A", "Task B", "Task C"]);
		expect(cards("Doing")).toEqual(["Task D"]);
		expect(cards("Done")).toEqual([]);
	});

	it("shows rows with a missing or deleted option in No Status", async () => {
		serverRows = [
			row("a", {}),
			row("b", { status: "deleted-option" }),
			row("c", { status: "done" }),
		];
		await renderBoard();
		expect(cards("No Status")).toEqual(["Task A", "Task B"]);
		expect(cards("Done")).toEqual(["Task C"]);
	});

	it("uses the property chosen for the view and keeps its empty group", async () => {
		serverRows = [row("a", { priority: "high" })];
		await renderBoard({ viewDetail: { ...view, groupBy: "priority" } });
		expect(cards("High")).toEqual(["Task A"]);
		expect(cards("No Priority")).toEqual([]);
		expect(screen.queryByRole("region", { name: "To do column" })).not.toBeInTheDocument();
	});

	it("goes back to Status when the chosen property can no longer group cards", async () => {
		await renderBoard({ viewDetail: { ...view, groupBy: "title" } });
		expect(cards("To do")).toEqual(["Task A", "Task B", "Task C"]);
	});
});

describe("a board without a group property", () => {
	it("adds a property with a name that is not used yet", async () => {
		const user = userEvent.setup();
		mocks.api.addProperty.mockResolvedValue({});
		renderWithClient(
			<Board properties={[title, { ...property("status", PropertyType.TEXT), name: "Status" }]} />,
		);
		await user.click(screen.getByRole("button", { name: "Add Status property" }));
		await waitFor(() => expect(mocks.api.addProperty).toHaveBeenCalledTimes(1));
		const [databaseId, input] = mocks.api.addProperty.mock.calls[0];
		expect(databaseId).toBe("db-1");
		expect(input.type).toBe("STATUS");
		expect(input.name).toMatch(/^Status .+/);
	});

	it("adds a Select property and reports a failure", async () => {
		const user = userEvent.setup();
		mocks.api.addProperty.mockRejectedValue(new Error("Forbidden"));
		renderWithClient(<Board properties={[title]} />);
		await user.click(screen.getByRole("button", { name: "Add Select property" }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't add property"),
		);
		expect(mocks.api.addProperty).toHaveBeenCalledWith("db-1", {
			name: "Select",
			type: "SELECT",
		});
	});

	it("only explains the problem to a viewer", () => {
		renderWithClient(<Board properties={[title]} readOnly />);
		expect(
			screen.getByText("Ask someone who can edit this page to add one."),
		).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});

describe("dropping a card", () => {
	it.each([
		["down past the next card", "a", "c", { previousRowId: "b", nextRowId: "c" }],
		["down to the end", "a", "todo", { previousRowId: "c", nextRowId: null }],
		["up to the start", "c", "a", { previousRowId: null, nextRowId: "a" }],
	])("moves it %s in the same column", async (_name, active, over, position) => {
		await renderBoard();
		await drop(active, over);
		await waitFor(() =>
			expect(mocks.api.moveRow).toHaveBeenCalledWith(active, position),
		);
		expect(mocks.api.setRowValue).not.toHaveBeenCalled();
	});

	it.each([
		["before a card", "d", "doing", { previousRowId: null, nextRowId: "d" }],
		["at the end of a column", "doing", "doing", { previousRowId: "d", nextRowId: null }],
		["in an empty column", "done", "done", { previousRowId: null, nextRowId: null }],
	])("changes its group when dropped %s", async (_name, over, value, position) => {
		await renderBoard();
		await drop("a", over);
		await waitFor(() => expect(mocks.api.moveRow).toHaveBeenCalledWith("a", position));
		expect(mocks.api.setRowValue).toHaveBeenCalledWith("a", "status", value);
	});

	it("clears the value in the column without a group", async () => {
		serverRows = [row("a", { priority: "high" })];
		await renderBoard({ viewDetail: { ...view, groupBy: "priority" } });
		await drop("a", "__no_group__");
		await waitFor(() =>
			expect(mocks.api.clearRowValue).toHaveBeenCalledWith("a", "priority"),
		);
		expect(mocks.api.setRowValue).not.toHaveBeenCalled();
	});

	it.each([
		["outside the board", "a", null],
		["on itself", "a", "a"],
		["before the card that already follows it", "a", "b"],
		["at the end where it already is", "c", "todo"],
		["on an unknown target", "a", "unknown"],
		["after it was deleted", "missing", "doing"],
	])("changes nothing when dropped %s", async (_name, active, over) => {
		await renderBoard();
		await drop(active, over);
		expect(mocks.api.moveRow).not.toHaveBeenCalled();
		expect(mocks.api.setRowValue).not.toHaveBeenCalled();
		expect(mocks.api.clearRowValue).not.toHaveBeenCalled();
	});

	it("keeps the manual order when the view is sorted", async () => {
		await renderBoard({
			viewDetail: { ...view, sorts: [{ propertyId: "title", direction: "asc" }] },
		});
		await drop("a", "c");
		expect(mocks.api.moveRow).not.toHaveBeenCalled();
		await drop("a", "d");
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenCalledWith("a", "status", "doing"),
		);
		expect(mocks.api.moveRow).not.toHaveBeenCalled();
	});

	it("reports separately when the group or the order cannot be saved", async () => {
		await renderBoard();
		mocks.api.setRowValue.mockRejectedValueOnce(new Error("Forbidden"));
		await drop("a", "done");
		await waitFor(() =>
			expect(mocks.toastError.mock.calls).toEqual([["Couldn't move card"]]),
		);
		await waitFor(() => expect(cards("To do")).toContain("Task A"));

		mocks.api.moveRow.mockRejectedValueOnce(new Error("Forbidden"));
		await drop("b", "todo");
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenLastCalledWith("Couldn't save card order"),
		);
	});
});

describe("while a card is dragged", () => {
	const line = () => document.querySelector("section [aria-hidden='true'].h-0\\.5");

	it("moves the drop line without drawing the cards again", async () => {
		await renderBoard();
		await act(async () => mocks.onDragStart?.({ active: { id: "a" } }));
		mocks.cardRendered.mockClear();

		await act(async () => mocks.onDragOver?.({ over: { id: "d" } }));
		expect(line()?.nextElementSibling).toHaveAccessibleName("Task D");
		await act(async () => mocks.onDragOver?.({ over: { id: "doing" } }));
		expect(line()?.previousElementSibling).toHaveAccessibleName("Task D");
		await act(async () => mocks.onDragOver?.({ over: { id: "b" } }));
		expect(line()).toBeNull();
		expect(mocks.cardRendered).not.toHaveBeenCalled();
	});
});

describe("using cards", () => {
	it("opens a card with a click or Enter but not from its buttons", async () => {
		const user = await renderBoard();
		const card = screen.getByRole("button", { name: "Task A" });
		await user.click(card);
		expect(onOpenRow).toHaveBeenLastCalledWith("a");
		screen.getByRole("button", { name: "Task B" }).focus();
		await user.keyboard("{Enter}");
		expect(onOpenRow).toHaveBeenLastCalledWith("b");

		await user.click(within(card).getByRole("button", { name: "Row actions" }));
		expect(screen.getByRole("button", { name: "Delete row" })).toBeInTheDocument();
		await user.keyboard("{Escape}");
		await user.click(within(card).getByRole("button", { name: "Rename" }));
		expect(within(card).getByRole("textbox")).toHaveValue("Task A");
		await user.type(within(card).getByRole("textbox"), " ready");
		expect(onOpenRow).toHaveBeenCalledTimes(2);
	});

	it("drops a card with Enter without opening it", async () => {
		const user = await renderBoard();
		screen.getByRole("button", { name: "Task A" }).focus();
		await user.keyboard(" ");
		await waitFor(() => expect(screen.getAllByText("Task A")).toHaveLength(2));
		await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
		await user.keyboard("{Enter}");
		await waitFor(() => expect(screen.getAllByText("Task A")).toHaveLength(1));
		expect(onOpenRow).not.toHaveBeenCalled();
	});

	it("cancels a keyboard move with Escape", async () => {
		const user = await renderBoard();
		screen.getByRole("button", { name: "Task A" }).focus();
		await user.keyboard(" ");
		await waitFor(() => expect(screen.getAllByText("Task A")).toHaveLength(2));
		await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.getAllByText("Task A")).toHaveLength(1));
		expect(mocks.api.moveRow).not.toHaveBeenCalled();
		expect(onOpenRow).not.toHaveBeenCalled();
	});

	it("only lets a viewer open cards", async () => {
		const user = await renderBoard({ readOnly: true });
		expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Add to To do" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "New group" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Edit To do" })).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Task A" }));
		expect(onOpenRow).toHaveBeenCalledWith("a");
	});
});

describe("adding cards and groups", () => {
	it("adds a card in its column and edits its name", async () => {
		mocks.api.createRow.mockImplementation(async () => {
			const created = { ...row("new", { status: "doing" }), values: [] };
			serverRows = [...serverRows, created];
			return created;
		});
		mocks.api.setRowValue.mockImplementation(async (rowId, propertyId, value) => {
			serverRows = serverRows.map((item) =>
				item.id === rowId
					? { ...item, values: [{ id: "v", propertyId, value }] }
					: item,
			);
		});
		const user = await renderBoard();
		await user.click(screen.getByRole("button", { name: "Add to Doing" }));

		expect(await within(column("Doing")).findByRole("textbox")).toHaveValue("");
		expect(mocks.api.createRow).toHaveBeenCalledWith("db-1", null);
		expect(mocks.api.setRowValue.mock.calls).toEqual([["new", "status", "doing"]]);
	});

	it("leaves a Select empty but still sets the default Status", async () => {
		mocks.api.createRow.mockResolvedValue(row("new", {}));
		const user = await renderBoard({ viewDetail: { ...view, groupBy: "priority" } });
		await user.click(screen.getByRole("button", { name: "Add to No Priority" }));
		await waitFor(() =>
			expect(mocks.api.setRowValue.mock.calls).toEqual([["new", "status", "todo"]]),
		);
	});

	it("tells apart a card that was not added and a value that was not set", async () => {
		const user = await renderBoard();
		mocks.api.createRow.mockRejectedValueOnce(new Error("Forbidden"));
		await user.click(screen.getByRole("button", { name: "Add to Doing" }));
		await waitFor(() =>
			expect(mocks.toastError.mock.calls).toEqual([["Couldn't add row"]]),
		);
		expect(mocks.api.setRowValue).not.toHaveBeenCalled();

		mocks.api.createRow.mockResolvedValueOnce(row("new", {}));
		mocks.api.setRowValue.mockRejectedValueOnce(new Error("Conflict"));
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Add to Doing" })).toBeEnabled(),
		);
		await user.click(screen.getByRole("button", { name: "Add to Doing" }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenLastCalledWith(
				"Row added, but some values couldn't be set",
			),
		);
	});

	it("adds a trimmed group but not a blank or existing one", async () => {
		mocks.api.addPropertyOption.mockResolvedValue({});
		const user = await renderBoard();
		const input = () => screen.queryByRole("textbox", { name: "New Status option" });

		await user.click(screen.getByRole("button", { name: "New group" }));
		await user.type(input()!, "   {Enter}");
		expect(input()).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "New group" }));
		await user.clear(input()!);
		await user.type(input()!, "dOnE{Enter}");
		expect(mocks.toastError).toHaveBeenCalledWith('"dOnE" already exists');
		expect(mocks.api.addPropertyOption).not.toHaveBeenCalled();

		await user.clear(input()!);
		await user.type(input()!, " Blocked {Enter}");
		await waitFor(() => expect(input()).not.toBeInTheDocument());
		expect(mocks.api.addPropertyOption.mock.calls).toEqual([
			["db-1", "status", { name: "Blocked" }],
		]);
	});

	it("keeps the group name after an error and drops it on Escape", async () => {
		mocks.api.addPropertyOption.mockRejectedValue(new Error("Forbidden"));
		const user = await renderBoard();
		await user.click(screen.getByRole("button", { name: "New group" }));
		const input = screen.getByRole("textbox", { name: "New Status option" });
		await user.type(input, "Blocked{Enter}");
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't add group"),
		);
		await waitFor(() => expect(input).toBeEnabled());
		expect(input).toHaveValue("Blocked");

		const attempts = mocks.api.addPropertyOption.mock.calls.length;
		input.focus();
		await user.keyboard("{Escape}");
		await user.click(screen.getByRole("button", { name: "New group" }));
		expect(screen.getByRole("textbox", { name: "New Status option" })).toHaveValue("");
		expect(mocks.api.addPropertyOption).toHaveBeenCalledTimes(attempts);
	});
});

describe("adding a group", () => {
	it("sends one request when Enter also blurs the input, then clears it", async () => {
		const user = await renderBoard();
		let finish: (value: unknown) => void = () => {};
		mocks.api.addPropertyOption.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		await user.click(screen.getByRole("button", { name: "New group" }));
		const input = screen.getByRole("textbox", { name: "New Status option" });
		await user.type(input, "Review{Enter}");
		fireEvent.blur(input);
		await act(async () => finish({}));
		await waitFor(() =>
			expect(
				screen.queryByRole("textbox", { name: "New Status option" }),
			).not.toBeInTheDocument(),
		);
		expect(mocks.api.addPropertyOption).toHaveBeenCalledTimes(1);
		expect(mocks.toastError).not.toHaveBeenCalled();
	});

	it("keeps the name when it is already used", async () => {
		const user = await renderBoard();
		await user.click(screen.getByRole("button", { name: "New group" }));
		const input = screen.getByRole("textbox", { name: "New Status option" });
		await user.type(input, "to do{Enter}");
		expect(mocks.toastError).toHaveBeenCalledWith('"to do" already exists');
		expect(input).toHaveValue("to do");
		expect(mocks.api.addPropertyOption).not.toHaveBeenCalled();
	});
});
