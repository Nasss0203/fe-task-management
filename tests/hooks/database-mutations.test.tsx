import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as mutations from "@/entities/database/model/database.mutations";
import { databaseKeys } from "@/entities/database/model/database.queries";
import {
	DatabaseViewType,
	PropertyType,
	type DatabaseRow,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";
import { createWrapper } from "../utils/test-utils";

const api = vi.hoisted(() => ({
	createRow: vi.fn(),
	deleteRow: vi.fn(),
	changeRowParent: vi.fn(),
	moveRow: vi.fn(),
	setRowValue: vi.fn(),
	clearRowValue: vi.fn(),
	addProperty: vi.fn(),
	deleteProperty: vi.fn(),
	renameProperty: vi.fn(),
	renameDatabase: vi.fn(),
	upsertCalendarFeed: vi.fn(),
	revokeCalendarFeed: vi.fn(),
	getGoogleCalendarAuthorizeUrl: vi.fn(),
	disconnectGoogleCalendar: vi.fn(),
	upsertGoogleCalendarSync: vi.fn(),
	deleteGoogleCalendarSync: vi.fn(),
	runGoogleCalendarSync: vi.fn(),
	renameView: vi.fn(),
	createView: vi.fn(),
	duplicateView: vi.fn(),
	deleteView: vi.fn(),
	setViewPropertyVisibility: vi.fn(),
	setViewPropertyWidth: vi.fn(),
	setViewSorts: vi.fn(),
	reorderViewProperties: vi.fn(),
	setViewGroup: vi.fn(),
	setViewFilters: vi.fn(),
	addPropertyOption: vi.fn(),
	updatePropertyOption: vi.fn(),
	deletePropertyOption: vi.fn(),
}));

vi.mock("@/entities/database/api/database.api", () => ({ databaseApi: api }));

const rowsKey = databaseKeys.rows("db-1");
const detailKey = databaseKeys.detail("db-1");
const viewsKey = databaseKeys.views("db-1");
const viewKey = databaseKeys.viewDetail("db-1", "view-1");

const rows: DatabaseRow[] = [
	{
		id: "a",
		databaseId: "db-1",
		values: [
			{ id: "value-title", propertyId: "title", value: "Task A" },
			{ id: "value-status", propertyId: "status", value: "todo" },
		],
	},
	{ id: "b", databaseId: "db-1", values: [] },
	{ id: "c", databaseId: "db-1", values: [] },
];

const view: DatabaseViewDetail = {
	id: "view-1",
	databaseId: "db-1",
	name: "All",
	type: DatabaseViewType.TABLE,
	position: "1",
	properties: [
		{ id: "vp-1", propertyId: "title", position: "0", visible: true, width: null },
		{ id: "vp-2", propertyId: "status", position: "1", visible: true, width: null },
		{ id: "vp-3", propertyId: "due", position: "2", visible: true, width: null },
	],
	sorts: [],
	filters: [],
	groupBy: null,
};

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function setup<T>(hook: () => T, seed?: (client: QueryClient) => void) {
	const { wrapper, queryClient } = createWrapper();
	seed?.(queryClient);
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const { result } = renderHook(hook, { wrapper });
	return { result, queryClient, invalidate };
}

function invalidatedKeys(invalidate: { mock: { calls: unknown[][] } }) {
	return invalidate.mock.calls.map(
		([filters]) => (filters as { queryKey: QueryKey }).queryKey,
	);
}

beforeEach(() => {
	vi.resetAllMocks();
});

describe("moveRowInList", () => {
	const ids = (list: { id: string }[]) => list.map(({ id }) => id).join("");
	const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
	const move = (
		rowId: string,
		previousRowId: string | null,
		nextRowId: string | null,
	) => mutations.moveRowInList(list, { rowId, previousRowId, nextRowId });

	it.each([
		["after the previous row", "a", "b", "c", "bac"],
		["before the next row", "c", null, "a", "cab"],
		["to the end without neighbours", "a", null, null, "bca"],
		["to the end when the next row is missing", "a", null, "missing", "bca"],
		["to the start when the previous row is missing", "c", "missing", null, "cab"],
	])("moves a row %s", (_name, rowId, previous, next, expected) => {
		expect(ids(move(rowId, previous, next))).toBe(expected);
		expect(ids(list)).toBe("abc");
	});

	it("keeps the list when the moved row is missing", () => {
		expect(move("missing", "a", null)).toBe(list);
	});
});

describe("optimistic row changes", () => {
	const seedRows = (client: QueryClient) => client.setQueryData(rowsKey, rows);
	const order = (client: QueryClient) =>
		client.getQueryData<DatabaseRow[]>(rowsKey)?.map(({ id }) => id);
	const valuesOf = (client: QueryClient) =>
		client.getQueryData<DatabaseRow[]>(rowsKey)?.[0].values;

	it("moves the row before the server answers, then refreshes the rows", async () => {
		const request = deferred<unknown>();
		api.moveRow.mockReturnValue(request.promise);
		const { result, queryClient, invalidate } = setup(
			() => mutations.useMoveDatabaseRow("db-1"),
			seedRows,
		);

		act(() =>
			result.current.mutate({ rowId: "a", previousRowId: "c", nextRowId: null }),
		);
		await waitFor(() => expect(order(queryClient)).toEqual(["b", "c", "a"]));
		expect(api.moveRow).toHaveBeenCalledWith("a", {
			previousRowId: "c",
			nextRowId: null,
		});
		expect(invalidate).not.toHaveBeenCalled();

		await act(async () => request.resolve({ id: "a", position: 4 }));
		await waitFor(() => expect(invalidatedKeys(invalidate)).toEqual([rowsKey]));
	});

	it("waits for the last pending write before refreshing the rows", async () => {
		const first = deferred<unknown>();
		const second = deferred<unknown>();
		api.setRowValue.mockReturnValue(first.promise);
		api.moveRow.mockReturnValue(second.promise);
		const { result, queryClient, invalidate } = setup(
			() => ({
				set: mutations.useSetDatabaseRowValue("db-1"),
				move: mutations.useMoveDatabaseRow("db-1"),
			}),
			seedRows,
		);

		act(() => {
			result.current.set.mutate({ rowId: "a", propertyId: "status", value: "x" });
			result.current.move.mutate({ rowId: "a", previousRowId: "c", nextRowId: null });
		});
		await waitFor(() => expect(order(queryClient)).toEqual(["b", "c", "a"]));
		await act(async () => first.resolve({}));
		await waitFor(() => expect(result.current.set.isSuccess).toBe(true));
		expect(invalidate).not.toHaveBeenCalled();
		await act(async () => second.resolve({}));
		await waitFor(() => expect(invalidatedKeys(invalidate)).toEqual([rowsKey]));
	});

	it("puts the row back when moving it fails", async () => {
		const request = deferred<unknown>();
		api.moveRow.mockReturnValue(request.promise);
		const { result, queryClient, invalidate } = setup(
			() => mutations.useMoveDatabaseRow("db-1"),
			seedRows,
		);

		act(() =>
			result.current.mutate({ rowId: "a", previousRowId: "c", nextRowId: null }),
		);
		await waitFor(() => expect(order(queryClient)).toEqual(["b", "c", "a"]));
		await act(async () => request.reject(new Error("Forbidden")));
		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(queryClient.getQueryData(rowsKey)).toEqual(rows);
		expect(invalidatedKeys(invalidate)).toEqual([rowsKey]);
	});

	it("shows a new value for that row and property only", async () => {
		const request = deferred<unknown>();
		api.setRowValue.mockReturnValue(request.promise);
		const { result, queryClient } = setup(
			() => mutations.useSetDatabaseRowValue("db-1"),
			seedRows,
		);

		act(() =>
			result.current.mutate({ rowId: "a", propertyId: "status", value: "done" }),
		);
		await waitFor(() =>
			expect(valuesOf(queryClient)).toEqual([
				rows[0].values[0],
				{ id: "optimistic-status", propertyId: "status", value: "done" },
			]),
		);
		expect(queryClient.getQueryData<DatabaseRow[]>(rowsKey)?.slice(1)).toEqual(
			rows.slice(1),
		);
		expect(api.setRowValue).toHaveBeenCalledWith("a", "status", "done");
		expect(api.clearRowValue).not.toHaveBeenCalled();
		await act(async () => request.resolve({}));
	});

	it("clears the cell for null but still saves 0, false and empty text", async () => {
		const { result, queryClient } = setup(
			() => mutations.useSetDatabaseRowValue("db-1"),
			seedRows,
		);

		for (const value of [0, false, ""]) {
			await act(() =>
				result.current.mutateAsync({ rowId: "a", propertyId: "status", value }),
			);
			expect(api.setRowValue).toHaveBeenLastCalledWith("a", "status", value);
		}
		expect(api.clearRowValue).not.toHaveBeenCalled();

		await act(() =>
			result.current.mutateAsync({
				rowId: "a",
				propertyId: "status",
				value: null,
			}),
		);
		expect(api.clearRowValue).toHaveBeenCalledWith("a", "status");
		expect(api.setRowValue).toHaveBeenCalledTimes(3);
		expect(valuesOf(queryClient)).toEqual([rows[0].values[0]]);
	});

	it.each([
		["a new value", "done", () => api.setRowValue],
		["a cleared value", null, () => api.clearRowValue],
	])("restores the old cell when saving %s fails", async (_name, value, call) => {
		const request = deferred<unknown>();
		call().mockReturnValue(request.promise);
		const { result, queryClient, invalidate } = setup(
			() => mutations.useSetDatabaseRowValue("db-1"),
			seedRows,
		);

		act(() =>
			result.current.mutate({ rowId: "a", propertyId: "status", value }),
		);
		await waitFor(() =>
			expect(valuesOf(queryClient)).not.toEqual(rows[0].values),
		);
		await act(async () => request.reject(new Error("Conflict")));
		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(queryClient.getQueryData(rowsKey)).toEqual(rows);
		expect(invalidatedKeys(invalidate)).toEqual([rowsKey]);
	});

	it("does not create a row list when rows have not loaded", async () => {
		api.moveRow.mockRejectedValue(new Error("Forbidden"));
		api.setRowValue.mockRejectedValue(new Error("Forbidden"));
		const move = setup(() => mutations.useMoveDatabaseRow("db-1"));
		const set = setup(() => mutations.useSetDatabaseRowValue("db-1"));

		await act(async () => {
			await move.result.current
				.mutateAsync({ rowId: "a", previousRowId: null, nextRowId: null })
				.catch(() => undefined);
			await set.result.current
				.mutateAsync({ rowId: "a", propertyId: "status", value: "x" })
				.catch(() => undefined);
		});
		expect(move.queryClient.getQueryData(rowsKey)).toBeUndefined();
		expect(set.queryClient.getQueryData(rowsKey)).toBeUndefined();
	});
});

describe("optimistic view changes", () => {
	const sorts = [{ propertyId: "due", direction: "desc" as const }];
	const filters = [{ propertyId: "status", operator: "is", value: "done" }];
	const cases = [
		{
			name: "sorts",
			run: () => {
				const mutation = mutations.useSetViewSorts("db-1", "view-1");
				return () => mutation.mutateAsync(sorts);
			},
			call: api.setViewSorts,
			input: sorts,
			expected: { ...view, sorts },
		},
		{
			name: "filters",
			run: () => {
				const mutation = mutations.useSetViewFilters("db-1", "view-1");
				return () => mutation.mutateAsync(filters);
			},
			call: api.setViewFilters,
			input: filters,
			expected: { ...view, filters },
		},
		{
			name: "group",
			run: () => {
				const mutation = mutations.useSetViewGroup("db-1", "view-1");
				return () => mutation.mutateAsync("status");
			},
			call: api.setViewGroup,
			input: "status",
			expected: { ...view, groupBy: "status" },
		},
		{
			name: "column order",
			run: () => {
				const mutation = mutations.useReorderViewProperties("db-1", "view-1");
				return () => mutation.mutateAsync(["status", "title"]);
			},
			call: api.reorderViewProperties,
			input: ["status", "title"],
			expected: {
				...view,
				properties: [
					{ ...view.properties[0], position: "1" },
					{ ...view.properties[1], position: "0" },
					view.properties[2],
				],
			},
		},
	];

	it.each(cases)(
		"shows the new $name at once and keeps the server's view",
		async ({ run, call, input, expected }) => {
			const request = deferred<DatabaseViewDetail>();
			call.mockReturnValue(request.promise);
			const { result, queryClient } = setup(run, (client) =>
				client.setQueryData(viewKey, view),
			);

			let saving!: Promise<DatabaseViewDetail>;
			act(() => {
				saving = result.current();
			});
			await waitFor(() =>
				expect(queryClient.getQueryData(viewKey)).toEqual(expected),
			);
			expect(call).toHaveBeenCalledWith("db-1", "view-1", input);

			const saved = { ...view, name: "Saved by the server" };
			await act(async () => {
				request.resolve(saved);
				await saving;
			});
			expect(queryClient.getQueryData(viewKey)).toEqual(saved);
		},
	);

	it.each(cases)(
		"restores the old $name when saving fails",
		async ({ run, call, expected }) => {
			const request = deferred<DatabaseViewDetail>();
			call.mockReturnValue(request.promise);
			const { result, queryClient } = setup(run, (client) =>
				client.setQueryData(viewKey, view),
			);

			let saving!: Promise<unknown>;
			act(() => {
				saving = result.current().catch((error: Error) => error.message);
			});
			await waitFor(() =>
				expect(queryClient.getQueryData(viewKey)).toEqual(expected),
			);
			await act(async () => {
				request.reject(new Error("Forbidden"));
				await saving;
			});
			await expect(saving).resolves.toBe("Forbidden");
			expect(queryClient.getQueryData(viewKey)).toEqual(view);
		},
	);

	it.each(cases)(
		"does not create a view from $name when none has loaded",
		async ({ run, call }) => {
			call.mockRejectedValue(new Error("Forbidden"));
			const { result, queryClient } = setup(run);
			await act(async () => {
				await result.current().catch(() => undefined);
			});
			expect(queryClient.getQueryData(viewKey)).toBeUndefined();
		},
	);
});

describe("changes that refresh data", () => {
	const cases = [
		{ name: "creating a row", run: () => { const m = mutations.useCreateDatabaseRow("db-1"); return () => m.mutateAsync("parent"); }, call: api.createRow, args: ["db-1", "parent"], keys: [rowsKey] },
		{ name: "creating a top-level row", run: () => { const m = mutations.useCreateDatabaseRow("db-1"); return () => m.mutateAsync(null); }, call: api.createRow, args: ["db-1", null], keys: [rowsKey] },
		{ name: "deleting a row", run: () => { const m = mutations.useDeleteDatabaseRow("db-1"); return () => m.mutateAsync("a"); }, call: api.deleteRow, args: ["a"], keys: [rowsKey] },
		{ name: "changing the parent", run: () => { const m = mutations.useChangeDatabaseRowParent("db-1"); return () => m.mutateAsync({ rowId: "a", parentRowId: null }); }, call: api.changeRowParent, args: ["a", null], keys: [rowsKey] },
		{ name: "adding a property", run: () => { const m = mutations.useAddDatabaseProperty("db-1"); return () => m.mutateAsync({ name: "Due", type: PropertyType.DATE }); }, call: api.addProperty, args: ["db-1", { name: "Due", type: "DATE" }], keys: [detailKey, viewsKey] },
		{ name: "deleting a property", run: () => { const m = mutations.useDeleteDatabaseProperty("db-1"); return () => m.mutateAsync("due"); }, call: api.deleteProperty, args: ["db-1", "due"], keys: [detailKey, viewsKey] },
		{ name: "renaming a property", run: () => { const m = mutations.useRenameDatabaseProperty("db-1"); return () => m.mutateAsync({ propertyId: "due", name: "Deadline" }); }, call: api.renameProperty, args: ["db-1", "due", "Deadline"], keys: [detailKey] },
		{ name: "renaming a view", run: () => { const m = mutations.useRenameDatabaseView("db-1"); return () => m.mutateAsync({ viewId: "view-1", name: "Mine" }); }, call: api.renameView, args: ["db-1", "view-1", "Mine"], keys: [viewsKey] },
		{ name: "creating a view", run: () => { const m = mutations.useCreateDatabaseView("db-1"); return () => m.mutateAsync({ name: "Board", type: DatabaseViewType.BOARD }); }, call: api.createView, args: ["db-1", { name: "Board", type: "BOARD" }], keys: [viewsKey] },
		{ name: "duplicating a view", run: () => { const m = mutations.useDuplicateDatabaseView("db-1"); return () => m.mutateAsync("view-1"); }, call: api.duplicateView, args: ["db-1", "view-1"], keys: [viewsKey] },
		{ name: "deleting a view", run: () => { const m = mutations.useDeleteDatabaseView("db-1"); return () => m.mutateAsync("view-1"); }, call: api.deleteView, args: ["db-1", "view-1"], keys: [viewsKey] },
		{ name: "adding an option", run: () => { const m = mutations.useAddPropertyOption("db-1", "status"); return () => m.mutateAsync({ name: "Done" }); }, call: api.addPropertyOption, args: ["db-1", "status", { name: "Done" }], keys: [detailKey] },
		{ name: "updating an option", run: () => { const m = mutations.useUpdatePropertyOption("db-1", "status"); return () => m.mutateAsync({ optionId: "done", name: "Done", color: "green" }); }, call: api.updatePropertyOption, args: ["db-1", "status", "done", { name: "Done", color: "green" }], keys: [detailKey] },
		{ name: "deleting an option", run: () => { const m = mutations.useDeletePropertyOption("db-1", "status"); return () => m.mutateAsync("done"); }, call: api.deletePropertyOption, args: ["db-1", "status", "done"], keys: [detailKey] },
	] satisfies {
		name: string;
		run: () => () => Promise<unknown>;
		call: ReturnType<typeof vi.fn>;
		args: unknown[];
		keys: QueryKey[];
	}[];

	it.each(cases)("$name refreshes what it changed", async ({ run, call, args, keys }) => {
		call.mockResolvedValue({});
		const { result, invalidate } = setup<() => Promise<unknown>>(run);
		await act(() => result.current());
		expect(call).toHaveBeenCalledWith(...args);
		expect(invalidatedKeys(invalidate)).toEqual(keys);
	});

	it.each(cases)("$name refreshes nothing when it fails", async ({ run, call }) => {
		call.mockRejectedValue(new Error("Forbidden"));
		const { result, invalidate } = setup<() => Promise<unknown>>(run);
		await act(async () => {
			await expect(result.current()).rejects.toThrow("Forbidden");
		});
		expect(invalidate).not.toHaveBeenCalled();
	});
});

describe("changes written to the cache", () => {
	it("updates the database name and refreshes page lists", async () => {
		api.renameDatabase.mockResolvedValue({ id: "db-1", name: "Roadmap" });
		const { result, queryClient, invalidate } = setup(
			() => mutations.useRenameDatabase("db-1"),
			(client) =>
				client.setQueryData(detailKey, {
					id: "db-1",
					pageId: "page-1",
					name: "Tasks",
					properties: [],
				}),
		);
		await act(() => result.current.mutateAsync("Roadmap"));
		expect(queryClient.getQueryData(detailKey)).toEqual({
			id: "db-1",
			pageId: "page-1",
			name: "Roadmap",
			properties: [],
		});
		expect(invalidatedKeys(invalidate)).toEqual([["pages", "workspace"]]);
	});

	it("does not create a database when its details have not loaded", async () => {
		api.renameDatabase.mockResolvedValue({ id: "db-1", name: "Roadmap" });
		const { result, queryClient } = setup(() => mutations.useRenameDatabase("db-1"));
		await act(() => result.current.mutateAsync("Roadmap"));
		expect(queryClient.getQueryData(detailKey)).toBeUndefined();
	});

	it("uses the returned view after a visibility or width change", async () => {
		const hidden = { ...view, name: "Hidden" };
		const wide = { ...view, name: "Wide" };
		api.setViewPropertyVisibility.mockResolvedValue(hidden);
		api.setViewPropertyWidth.mockResolvedValue(wide);

		const visibility = setup(() =>
			mutations.useSetViewPropertyVisibility("db-1", "view-1"),
		);
		await act(() =>
			visibility.result.current.mutateAsync({ propertyId: "due", visible: false }),
		);
		expect(api.setViewPropertyVisibility).toHaveBeenCalledWith("db-1", "view-1", "due", false);
		expect(visibility.queryClient.getQueryData(viewKey)).toEqual(hidden);
		expect(invalidatedKeys(visibility.invalidate)).toEqual([viewKey]);

		const width = setup(() => mutations.useSetViewPropertyWidth("db-1", "view-1"));
		await act(() =>
			width.result.current.mutateAsync({ propertyId: "due", width: 240 }),
		);
		expect(api.setViewPropertyWidth).toHaveBeenCalledWith("db-1", "view-1", "due", 240);
		expect(width.queryClient.getQueryData(viewKey)).toEqual(wide);
		expect(width.invalidate).not.toHaveBeenCalled();
	});

	it("stores a calendar feed and removes it after it is revoked", async () => {
		const feed = { token: "feed-token", datePropertyId: "due" };
		api.upsertCalendarFeed.mockResolvedValue(feed);
		api.revokeCalendarFeed.mockResolvedValue(undefined);
		const { result, queryClient } = setup(() => ({
			save: mutations.useUpsertCalendarFeed("db-1"),
			revoke: mutations.useRevokeCalendarFeed("db-1"),
		}));
		const key = databaseKeys.calendarFeed("db-1");

		await act(() => result.current.save.mutateAsync("due"));
		expect(queryClient.getQueryData(key)).toEqual(feed);
		await act(() => result.current.revoke.mutateAsync());
		expect(queryClient.getQueryData(key)).toBeNull();
	});

	it("keeps the feed when revoking it fails", async () => {
		const feed = { token: "feed-token", datePropertyId: "due" };
		const key = databaseKeys.calendarFeed("db-1");
		api.revokeCalendarFeed.mockRejectedValue(new Error("Forbidden"));
		const { result, queryClient } = setup(
			() => mutations.useRevokeCalendarFeed("db-1"),
			(client) => client.setQueryData(key, feed),
		);
		await act(async () => {
			await expect(result.current.mutateAsync()).rejects.toThrow("Forbidden");
		});
		expect(queryClient.getQueryData(key)).toEqual(feed);
	});

	it("keeps the Google connection when only the sync is removed", async () => {
		const status = {
			connected: true,
			googleEmail: "person@example.com",
			connectionError: null,
			sync: {
				datePropertyId: "due",
				assignedToMeOnly: false,
				lastSyncedAt: null,
				lastError: null,
			},
		};
		api.upsertGoogleCalendarSync.mockResolvedValue(status);
		api.deleteGoogleCalendarSync.mockResolvedValue(undefined);
		const { result, queryClient } = setup(() => ({
			save: mutations.useUpsertGoogleCalendarSync("db-1"),
			remove: mutations.useDeleteGoogleCalendarSync("db-1"),
		}));
		const key = databaseKeys.googleCalendarSync("db-1");

		await act(() => result.current.remove.mutateAsync());
		expect(queryClient.getQueryData(key)).toBeUndefined();

		await act(() => result.current.save.mutateAsync({ datePropertyId: "due" }));
		expect(queryClient.getQueryData(key)).toEqual(status);
		await act(() => result.current.remove.mutateAsync());
		expect(queryClient.getQueryData(key)).toEqual({ ...status, sync: null });
	});

	it("refreshes the Google status of every database after disconnecting", async () => {
		api.disconnectGoogleCalendar.mockResolvedValue(undefined);
		const { result, queryClient } = setup(
			() => mutations.useDisconnectGoogleCalendar(),
			(client) => {
				client.setQueryData(databaseKeys.googleCalendarSync("db-1"), {});
				client.setQueryData(databaseKeys.googleCalendarSync("db-2"), {});
				client.setQueryData(rowsKey, rows);
			},
		);
		await act(() => result.current.mutateAsync());
		const stale = (key: QueryKey) => queryClient.getQueryState(key)?.isInvalidated;
		expect(stale(databaseKeys.googleCalendarSync("db-1"))).toBe(true);
		expect(stale(databaseKeys.googleCalendarSync("db-2"))).toBe(true);
		expect(stale(rowsKey)).toBe(false);
	});

	it("returns the Google address and starts a sync for the chosen database", async () => {
		api.getGoogleCalendarAuthorizeUrl.mockResolvedValue("https://accounts.google.com/x");
		api.runGoogleCalendarSync.mockResolvedValue(undefined);
		const { result } = setup(() => ({
			connect: mutations.useConnectGoogleCalendar(),
			run: mutations.useRunGoogleCalendarSync("db-1"),
		}));
		await act(async () => {
			await expect(
				result.current.connect.mutateAsync("/page/page-1"),
			).resolves.toBe("https://accounts.google.com/x");
			await result.current.run.mutateAsync();
		});
		expect(api.getGoogleCalendarAuthorizeUrl).toHaveBeenCalledWith("/page/page-1");
		expect(api.runGoogleCalendarSync).toHaveBeenCalledWith("db-1");
	});
});
