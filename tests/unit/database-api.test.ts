import { afterEach, describe, expect, it, vi } from "vitest";

import { calendarFeedUrl, databaseApi } from "@/entities/database/api/database.api";
import {
	DatabaseViewType,
	PropertyType,
} from "@/entities/database/model/database.types";
import instance from "@/shared/api/api-client";

afterEach(() => vi.restoreAllMocks());

const result = { id: "server-result" };

function spy(method: "get" | "post" | "patch" | "put" | "delete") {
	return vi.spyOn(instance, method).mockResolvedValue({ data: { data: result } });
}

describe("database reads", () => {
	const signal = new AbortController().signal;

	it.each([
		["getById", "/databases/db-1", (token?: string) => databaseApi.getById("db-1", signal, token)],
		["getViews", "/databases/db-1/views", (token?: string) => databaseApi.getViews("db-1", signal, token)],
		["getViewById", "/databases/db-1/views/view-1", (token?: string) => databaseApi.getViewById("db-1", "view-1", signal, token)],
		["getRows", "/databases/db-1/rows", (token?: string) => databaseApi.getRows("db-1", signal, token)],
		["getPeople", "/databases/db-1/rows/people", (token?: string) => databaseApi.getPeople("db-1", signal, token)],
	] as const)("%s sends the share token only when there is one", async (_name, url, call) => {
		const get = spy("get");

		await expect(call("share-token")).resolves.toBe(result);
		expect(get).toHaveBeenLastCalledWith(url, {
			signal,
			headers: { "X-Page-Share-Token": "share-token" },
		});

		await call();
		expect(get).toHaveBeenLastCalledWith(url, { signal, headers: undefined });
	});

	it("loads a single row without a share header", async () => {
		const get = spy("get");
		await expect(databaseApi.getRow("row-1", signal)).resolves.toBe(result);
		expect(get).toHaveBeenCalledWith("/database-rows/row-1", { signal });
	});

	it("loads the calendar feed and the Google Calendar sync status", async () => {
		const get = spy("get");
		await expect(databaseApi.getCalendarFeed("db-1")).resolves.toBe(result);
		expect(get).toHaveBeenLastCalledWith("/databases/db-1/calendar-feed");
		await expect(databaseApi.getGoogleCalendarSync("db-1")).resolves.toBe(result);
		expect(get).toHaveBeenLastCalledWith("/databases/db-1/google-calendar-sync");
	});
});

describe("database writes", () => {
	it("creates a row at the top level unless a parent is given", async () => {
		const post = spy("post");
		await expect(databaseApi.createRow("db-1")).resolves.toBe(result);
		expect(post).toHaveBeenLastCalledWith("/databases/db-1/rows", { parentRowId: null });
		await databaseApi.createRow("db-1", "row-1");
		expect(post).toHaveBeenLastCalledWith("/databases/db-1/rows", { parentRowId: "row-1" });
	});

	it.each([
		["createDatabase", () => databaseApi.createDatabase("page-1", { name: "Tasks", title_only: true }), "/pages/page-1/databases", { name: "Tasks", title_only: true }],
		["addProperty", () => databaseApi.addProperty("db-1", { name: "Due", type: PropertyType.DATE }), "/databases/db-1/properties", { name: "Due", type: "DATE" }],
		["createView", () => databaseApi.createView("db-1", { name: "Board", type: DatabaseViewType.BOARD }), "/databases/db-1/views", { name: "Board", type: "BOARD" }],
		["addPropertyOption", () => databaseApi.addPropertyOption("db-1", "prop-1", { name: "Done", color: null }), "/databases/db-1/properties/prop-1/options", { name: "Done", color: null }],
	] as const)("%s posts its input", async (_name, call, url, body) => {
		const post = spy("post");
		await expect(call()).resolves.toBe(result);
		expect(post).toHaveBeenCalledWith(url, body);
	});

	it("duplicates a view", async () => {
		const post = spy("post");
		await expect(databaseApi.duplicateView("db-1", "view-1")).resolves.toBe(result);
		expect(post).toHaveBeenCalledWith("/databases/db-1/views/view-1/duplicate");
	});

	const view = "/databases/db-1/views/view-1";
	it.each([
		["changeRowParent", () => databaseApi.changeRowParent("row-1", null), "/database-rows/row-1/parent", { parentRowId: null }],
		["moveRow", () => databaseApi.moveRow("row-1", { previousRowId: "row-0", nextRowId: null }), "/database-rows/row-1/position", { previousRowId: "row-0", nextRowId: null }],
		["setRowValue", () => databaseApi.setRowValue("row-1", "prop-1", 0), "/database-rows/row-1/values/prop-1", { value: 0 }],
		["renameProperty", () => databaseApi.renameProperty("db-1", "prop-1", "Owner"), "/databases/db-1/properties/prop-1", { name: "Owner" }],
		["renameDatabase", () => databaseApi.renameDatabase("db-1", "Tasks"), "/databases/db-1", { name: "Tasks" }],
		["renameView", () => databaseApi.renameView("db-1", "view-1", "Mine"), view, { name: "Mine" }],
		["setViewPropertyVisibility", () => databaseApi.setViewPropertyVisibility("db-1", "view-1", "prop-1", false), `${view}/properties/prop-1/visibility`, { visible: false }],
		["setViewPropertyWidth", () => databaseApi.setViewPropertyWidth("db-1", "view-1", "prop-1", null), `${view}/properties/prop-1/width`, { width: null }],
		["setViewSorts", () => databaseApi.setViewSorts("db-1", "view-1", []), `${view}/sorts`, { sorts: [] }],
		["reorderViewProperties", () => databaseApi.reorderViewProperties("db-1", "view-1", ["b", "a"]), `${view}/properties/order`, { propertyIds: ["b", "a"] }],
		["setViewGroup", () => databaseApi.setViewGroup("db-1", "view-1", null), `${view}/group`, { propertyId: null }],
		["setViewFilters", () => databaseApi.setViewFilters("db-1", "view-1", []), `${view}/filters`, { filters: [] }],
		["updatePropertyOption", () => databaseApi.updatePropertyOption("db-1", "prop-1", "opt-1", { name: "Done", color: "green" }), "/databases/db-1/properties/prop-1/options/opt-1", { name: "Done", color: "green" }],
	] as const)("%s patches its resource", async (_name, call, url, body) => {
		const patch = spy("patch");
		await expect(call()).resolves.toBe(result);
		expect(patch).toHaveBeenCalledWith(url, body);
	});

	it.each([
		["deleteProperty", () => databaseApi.deleteProperty("db-1", "prop-1"), "/databases/db-1/properties/prop-1", result],
		["deleteView", () => databaseApi.deleteView("db-1", "view-1"), "/databases/db-1/views/view-1", result],
		["deletePropertyOption", () => databaseApi.deletePropertyOption("db-1", "prop-1", "opt-1"), "/databases/db-1/properties/prop-1/options/opt-1", result],
		["deleteRow", () => databaseApi.deleteRow("row-1"), "/database-rows/row-1", undefined],
		["clearRowValue", () => databaseApi.clearRowValue("row-1", "prop-1"), "/database-rows/row-1/values/prop-1", undefined],
		["revokeCalendarFeed", () => databaseApi.revokeCalendarFeed("db-1"), "/databases/db-1/calendar-feed", undefined],
		["deleteGoogleCalendarSync", () => databaseApi.deleteGoogleCalendarSync("db-1"), "/databases/db-1/google-calendar-sync", undefined],
		["disconnectGoogleCalendar", () => databaseApi.disconnectGoogleCalendar(), "/integrations/google-calendar", undefined],
	] as const)("%s deletes its resource", async (_name, call, url, expected) => {
		const remove = spy("delete");
		await expect(call()).resolves.toBe(expected);
		expect(remove).toHaveBeenCalledWith(url);
	});

	it("passes a failed request on to the caller", async () => {
		const error = new Error("Forbidden");
		vi.spyOn(instance, "patch").mockRejectedValue(error);
		await expect(databaseApi.setRowValue("row-1", "prop-1", "x")).rejects.toBe(error);
	});
});

describe("CSV import", () => {
	const file = new File(["Name\nAn"], "tasks.csv", { type: "text/csv" });

	it("sends the file, the dry run flag, the time zone and the mapping", async () => {
		const post = spy("post");
		await expect(
			databaseApi.importRows("db-1", file, {
				mapping: ["prop-1", null, { type: PropertyType.NUMBER }],
				dryRun: true,
			}),
		).resolves.toBe(result);

		const [url, body] = post.mock.calls[0] as [string, FormData];
		expect(url).toBe("/databases/db-1/rows/import");
		expect((body.get("file") as File).name).toBe("tasks.csv");
		expect(body.get("dryRun")).toBe("true");
		expect(body.get("timeZone")).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
		expect(JSON.parse(body.get("mapping") as string)).toEqual([
			"prop-1",
			null,
			{ type: "NUMBER" },
		]);
	});

	it("leaves the mapping out so the server can suggest one", async () => {
		const post = spy("post");
		await databaseApi.importRows("db-1", file, { mapping: null, dryRun: false });
		const body = post.mock.calls[0][1] as FormData;
		expect(body.has("mapping")).toBe(false);
		expect(body.get("dryRun")).toBe("false");
	});

	it("sends where a new database should be created", async () => {
		const post = spy("post");
		await expect(
			databaseApi.importCsvAsDatabase("page-1", file, {
				target: "child_page",
				mapping: ["title"],
				dryRun: false,
			}),
		).resolves.toBe(result);

		const [url, body] = post.mock.calls[0] as [string, FormData];
		expect(url).toBe("/page/page-1/import-csv");
		expect(body.get("target")).toBe("child_page");
		expect(body.get("mapping")).toBe('["title"]');
	});
});

describe("calendar connections", () => {
	it("saves the calendar feed and the Google Calendar sync", async () => {
		const put = spy("put");
		await expect(databaseApi.upsertCalendarFeed("db-1", "due")).resolves.toBe(result);
		expect(put).toHaveBeenLastCalledWith("/databases/db-1/calendar-feed", {
			datePropertyId: "due",
		});

		const body = { datePropertyId: "due", assignedToMeOnly: true };
		await expect(databaseApi.upsertGoogleCalendarSync("db-1", body)).resolves.toBe(result);
		expect(put).toHaveBeenLastCalledWith("/databases/db-1/google-calendar-sync", body);
	});

	it("starts a sync without returning data", async () => {
		const post = spy("post");
		await expect(databaseApi.runGoogleCalendarSync("db-1")).resolves.toBeUndefined();
		expect(post).toHaveBeenCalledWith("/databases/db-1/google-calendar-sync/run");
	});

	it("returns only the Google authorization address", async () => {
		const post = vi.spyOn(instance, "post").mockResolvedValue({
			data: { data: { url: "https://accounts.google.com/authorize" } },
		});
		await expect(
			databaseApi.getGoogleCalendarAuthorizeUrl("/page/page-1"),
		).resolves.toBe("https://accounts.google.com/authorize");
		expect(post).toHaveBeenCalledWith("/integrations/google-calendar/authorize-url", {
			returnTo: "/page/page-1",
		});
	});

	it("builds the feed address from the API address", () => {
		expect(calendarFeedUrl("feed-token")).toBe(
			`${process.env.NEXT_PUBLIC_API_URL}/calendar-feeds/feed-token.ics`,
		);
	});
});
