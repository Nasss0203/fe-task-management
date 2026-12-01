import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	PropertyType,
	type DatabaseProperty,
	type DatabaseViewFilter,
	type DatabaseViewSort,
} from "@/entities/database/model/database.types";
import { DatabaseViewFilterPopover } from "@/widgets/database-view/ui/database-view-filter-popover";
import { DatabaseViewSortPopover } from "@/widgets/database-view/ui/database-view-sort-popover";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	toastError: vi.fn(),
	setViewFilters: vi.fn(),
	setViewSorts: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("@/entities/database/api/database.api", () => ({
	databaseApi: {
		setViewFilters: mocks.setViewFilters,
		setViewSorts: mocks.setViewSorts,
	},
}));

const property = (
	id: string,
	type: PropertyType,
	position: string,
	options: [string, string][] = [],
): DatabaseProperty => ({
	id,
	name: id[0].toUpperCase() + id.slice(1),
	type,
	isDefault: false,
	isHideable: true,
	position,
	options: options.map(([optionId, optionPosition]) => ({
		id: optionId,
		name: optionId[0].toUpperCase() + optionId.slice(1),
		position: optionPosition,
		color: null,
	})),
});

const properties = [
	property("status", PropertyType.STATUS, "10", [["todo", "10"], ["done", "2"]]),
	property("name", PropertyType.TITLE, "1"),
	property("cost", PropertyType.NUMBER, "2"),
	property("due", PropertyType.DATE, "3"),
	property("ready", PropertyType.CHECKBOX, "4"),
	property("owner", PropertyType.PERSON, "5"),
];

function Filters({ initial = [], items = properties }: { initial?: DatabaseViewFilter[]; items?: DatabaseProperty[] }) {
	const [filters, setFilters] = useState(initial);
	mocks.setViewFilters.mockImplementation(async (_db, _view, next) => {
		setFilters(next);
		return {};
	});
	return (
		<DatabaseViewFilterPopover
			databaseId='db-1'
			viewId='view-1'
			properties={items}
			filters={filters}
		/>
	);
}

function Sorts({ initial = [], items = properties }: { initial?: DatabaseViewSort[]; items?: DatabaseProperty[] }) {
	const [sorts, setSorts] = useState(initial);
	mocks.setViewSorts.mockImplementation(async (_db, _view, next) => {
		setSorts(next);
		return {};
	});
	return (
		<DatabaseViewSortPopover
			databaseId='db-1'
			viewId='view-1'
			properties={items}
			sorts={sorts}
		/>
	);
}

const lastSaved = (mock: ReturnType<typeof vi.fn>) =>
	waitFor(() => expect(mock).toHaveBeenCalled()).then(() => mock.mock.lastCall?.[2]);

beforeEach(() => vi.resetAllMocks());

describe("filters", () => {
	const open = async (filters: DatabaseViewFilter[] = []) => {
		const user = userEvent.setup();
		renderWithClient(<Filters initial={filters} />);
		await user.click(screen.getByRole("button", { name: /^Filter/ }));
		return user;
	};

	it("lists only properties that can be filtered, in order", async () => {
		await open();
		expect(
			screen
				.getAllByRole("button")
				.map((button) => button.textContent)
				.filter(Boolean),
		).toEqual(["Name", "Cost", "Due", "Ready", "Status"]);
	});

	it.each([
		["Name", { propertyId: "name", operator: "contains", value: null }],
		["Cost", { propertyId: "cost", operator: "eq", value: null }],
		["Status", { propertyId: "status", operator: "is", value: "todo" }],
		["Ready", { propertyId: "ready", operator: "is_checked", value: null }],
	])("starts a filter on %s with a value it can use", async (name, expected) => {
		const user = await open();
		await user.click(screen.getByRole("button", { name }));
		expect(await lastSaved(mocks.setViewFilters)).toEqual([expected]);
		expect(mocks.setViewFilters).toHaveBeenCalledWith("db-1", "view-1", [expected]);
		expect(
			await screen.findByRole("button", { name: `Remove filter on ${name}` }),
		).toBeInTheDocument();
	});

	it("does not count or keep a filter on a deleted property", async () => {
		const user = await open([
			{ propertyId: "deleted", operator: "contains", value: "x" },
			{ propertyId: "name", operator: "contains", value: "plan" },
		]);
		expect(
			screen.getByRole("button", { name: "Filter (1 active)" }),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Add filter" }));
		await user.click(screen.getByRole("button", { name: "Ready" }));
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "name", operator: "contains", value: "plan" },
			{ propertyId: "ready", operator: "is_checked", value: null },
		]);
	});

	it("keeps or resets the value when the condition changes", async () => {
		const user = await open([
			{ propertyId: "status", operator: "is", value: "done" },
		]);
		const choose = async (name: string) => {
			await user.click(screen.getByRole("button", { name: "Condition for Status" }));
			await user.click(await screen.findByRole("menuitem", { name }));
		};
		const status = (operator: string, value: string | null) => [
			{ propertyId: "status", operator, value },
		];

		await choose("is not");
		expect(await lastSaved(mocks.setViewFilters)).toEqual(status("is_not", "done"));
		await choose("is empty");
		await waitFor(() =>
			expect(mocks.setViewFilters.mock.lastCall?.[2]).toEqual(status("is_empty", null)),
		);
		expect(
			screen.queryByRole("button", { name: "Value for Status" }),
		).not.toBeInTheDocument();
		await choose("is");
		await waitFor(() =>
			expect(mocks.setViewFilters.mock.lastCall?.[2]).toEqual(status("is", "todo")),
		);
	});

	it("lists the options in order and changes only that filter", async () => {
		const user = await open([
			{ propertyId: "status", operator: "is", value: "todo" },
			{ propertyId: "name", operator: "contains", value: "plan" },
		]);
		await user.click(screen.getByRole("button", { name: "Value for Status" }));
		expect(
			(await screen.findAllByRole("menuitem")).map((item) => item.textContent),
		).toEqual(["Done", "Todo"]);
		await user.click(screen.getByRole("menuitem", { name: "Done" }));
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "status", operator: "is", value: "done" },
			{ propertyId: "name", operator: "contains", value: "plan" },
		]);
	});

	it("saves numbers as numbers and an empty number as null", async () => {
		const user = await open([{ propertyId: "cost", operator: "eq", value: null }]);
		const input = () => screen.getByRole("spinbutton", { name: "Value for Cost" });
		await user.type(input(), "0{Enter}");
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "cost", operator: "eq", value: 0 },
		]);
		await waitFor(() => expect(input()).toHaveValue(0));
		await user.clear(input());
		await user.tab();
		await waitFor(() =>
			expect(mocks.setViewFilters.mock.lastCall?.[2]).toEqual([
				{ propertyId: "cost", operator: "eq", value: null },
			]),
		);
		expect(mocks.setViewFilters).toHaveBeenCalledTimes(2);
	});

	it("saves text once, and not when it did not change", async () => {
		const user = await open([
			{ propertyId: "name", operator: "contains", value: "plan" },
		]);
		const input = () => screen.getByRole("textbox", { name: "Value for Name" });
		await user.click(input());
		await user.tab();
		expect(mocks.setViewFilters).not.toHaveBeenCalled();
		await user.type(input(), "s{Enter}");
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "name", operator: "contains", value: "plans" },
		]);
		expect(mocks.setViewFilters).toHaveBeenCalledTimes(1);
	});

	it("saves a date as soon as it is chosen", async () => {
		const user = await open([{ propertyId: "due", operator: "before", value: null }]);
		await user.type(screen.getByLabelText("Value for Due"), "2026-12-31");
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "due", operator: "before", value: "2026-12-31" },
		]);
	});

	it("removes one filter, then all of them", async () => {
		const user = await open([
			{ propertyId: "name", operator: "contains", value: "plan" },
			{ propertyId: "ready", operator: "is_checked", value: null },
			{ propertyId: "due", operator: "is_empty", value: null },
		]);
		await user.click(screen.getByRole("button", { name: "Remove filter on Ready" }));
		expect(await lastSaved(mocks.setViewFilters)).toEqual([
			{ propertyId: "name", operator: "contains", value: "plan" },
			{ propertyId: "due", operator: "is_empty", value: null },
		]);
		await user.click(screen.getByRole("button", { name: "Delete filters" }));
		await waitFor(() =>
			expect(mocks.setViewFilters.mock.lastCall?.[2]).toEqual([]),
		);
		expect(await screen.findByText("Filter by")).toBeInTheDocument();
	});

	it("stops at ten filters", async () => {
		await open(
			Array.from({ length: 10 }, () => ({
				propertyId: "name",
				operator: "is_empty",
				value: null,
			})),
		);
		expect(screen.getByRole("button", { name: "Add filter" })).toBeDisabled();
	});

	it("reports a filter that could not be saved", async () => {
		const user = await open([{ propertyId: "ready", operator: "is_checked", value: null }]);
		mocks.setViewFilters.mockRejectedValue(new Error("Forbidden"));
		await user.click(screen.getByRole("button", { name: "Delete filters" }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't update filters"),
		);
	});

	it("explains when no property can be filtered", async () => {
		const user = userEvent.setup();
		renderWithClient(
			<Filters items={[property("owner", PropertyType.PERSON, "1")]} />,
		);
		await user.click(screen.getByRole("button", { name: "Filter" }));
		expect(screen.getByText("No properties can be filtered.")).toBeInTheDocument();
	});
});

describe("sorts", () => {
	const open = async (sorts: DatabaseViewSort[] = [], items = properties) => {
		const user = userEvent.setup();
		renderWithClient(<Sorts initial={sorts} items={items} />);
		await user.click(screen.getByRole("button", { name: /^Sort/ }));
		return user;
	};

	it("adds an ascending sort and hides properties already used", async () => {
		const user = await open([
			{ propertyId: "deleted", direction: "asc" },
			{ propertyId: "name", direction: "desc" },
		]);
		expect(screen.getByRole("button", { name: "Sort (1 active)" })).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Add sort" }));
		expect(screen.queryByRole("button", { name: "Name" })).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Cost" }));
		expect(await lastSaved(mocks.setViewSorts)).toEqual([
			{ propertyId: "name", direction: "desc" },
			{ propertyId: "cost", direction: "asc" },
		]);
	});

	it("changes the direction, removes one sort and deletes the rest", async () => {
		const user = await open([
			{ propertyId: "name", direction: "asc" },
			{ propertyId: "cost", direction: "desc" },
		]);
		await user.click(screen.getByRole("button", { name: "Sort Name descending" }));
		expect(await lastSaved(mocks.setViewSorts)).toEqual([
			{ propertyId: "name", direction: "desc" },
			{ propertyId: "cost", direction: "desc" },
		]);
		await user.click(await screen.findByRole("button", { name: "Sort Name ascending" }));
		await waitFor(() =>
			expect(mocks.setViewSorts.mock.lastCall?.[2][0]).toEqual({
				propertyId: "name",
				direction: "asc",
			}),
		);
		await user.click(screen.getByRole("button", { name: "Remove sort by Name" }));
		await waitFor(() =>
			expect(mocks.setViewSorts.mock.lastCall?.[2]).toEqual([
				{ propertyId: "cost", direction: "desc" },
			]),
		);
		await user.click(screen.getByRole("button", { name: "Delete sort" }));
		await waitFor(() => expect(mocks.setViewSorts.mock.lastCall?.[2]).toEqual([]));
	});

	it("stops at five sorts and goes back from the property list", async () => {
		const items = Array.from({ length: 6 }, (_, index) =>
			property(`text${index}`, PropertyType.TEXT, String(index)),
		);
		const sort = (count: number): DatabaseViewSort[] =>
			items
				.slice(0, count)
				.map(({ id }) => ({ propertyId: id, direction: "asc" }));
		const user = await open(sort(4), items);
		await user.click(screen.getByRole("button", { name: "Add sort" }));
		await user.click(screen.getByRole("button", { name: "Back" }));
		expect(screen.getByText("Sorted by")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Add sort" }));
		await user.click(screen.getByRole("button", { name: "Text4" }));
		expect(await lastSaved(mocks.setViewSorts)).toEqual(sort(5));
		expect(await screen.findByRole("button", { name: "Add sort" })).toBeDisabled();
	});

	it("reports a sort that could not be saved", async () => {
		const user = await open([{ propertyId: "name", direction: "asc" }]);
		mocks.setViewSorts.mockRejectedValue(new Error("Forbidden"));
		await user.click(screen.getByRole("button", { name: "Delete sort" }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't update sort"),
		);
	});
});
