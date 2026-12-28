import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it, vi } from "vitest";

import type { TemplatePreview } from "@/entities/template/model/template.types";
import { createSandboxAdapter } from "@/features/template-preview/model/sandbox/sandbox-adapter";
import { handleSandboxRequest } from "@/features/template-preview/model/sandbox/sandbox-router";
import {
	type SandboxState,
	snapshotToSandbox,
} from "@/features/template-preview/model/sandbox/snapshot-to-sandbox";

function block(id: string, order: number, parent: string | null = null, type = "TEXT") {
	return {
		id,
		version_id: "ver-1",
		parent_block_id: parent,
		type,
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: order,
		content: { text: id },
		style_config: {},
		data_config: type === "DATABASE_VIEW" ? { database_id: "db-1", view_id: "view-1" } : {},
		created_by: "creator",
		is_open: true,
		created_at: "2026-11-24T00:00:00.000Z",
		updated_at: "2026-11-24T00:00:00.000Z",
	};
}

const snapshot = {
	template: { id: "tpl-1", name: "Demo", icon: "📄", cover_url: null },
	version: { id: "ver-1" },
	blocks: [block("a", 0), block("b", 1), block("c", 2), block("db", 3, null, "DATABASE_VIEW")],
	databases: [
		{
			id: "db-1",
			version_id: "ver-1",
			name: "Tasks",
			properties: [
				{ id: "p-name", template_database_id: "db-1", name: "Name", type: "TITLE", is_default: true, is_hideable: false, position: "0", options: [] },
				{
					id: "p-status",
					template_database_id: "db-1",
					name: "Status",
					type: "SELECT",
					is_default: false,
					is_hideable: true,
					position: "1",
					options: [{ id: "opt-1", template_property_id: "p-status", name: "Todo", color: "blue", position: "0" }],
				},
			],
			views: [
				{
					id: "view-1",
					template_database_id: "db-1",
					name: "Table",
					type: "TABLE",
					position: "0",
					properties: [{ id: "vp-1", template_view_id: "view-1", template_property_id: "p-name", position: "0", visible: true, width: 200 }],
				},
			],
			rows: [
				{
					id: "row-1",
					template_database_id: "db-1",
					values: [
						{ id: "v-1", template_row_id: "row-1", template_property_id: "p-name", value: "Ship" },
						{ id: "v-2", template_row_id: "row-1", template_property_id: "p-status", value: "opt-1" },
					],
				},
			],
		},
	],
} as unknown as TemplatePreview;

const PAGE = "template-demo-page-ver-1";

function sequentialIds() {
	let next = 0;
	return () => `new-${++next}`;
}

function run(state: SandboxState, method: string, path: string, body?: unknown, newId = sequentialIds()) {
	const result = handleSandboxRequest(state, { method, path, body }, newId);
	if (!result) throw new Error(`not a sandbox request: ${method} ${path}`);
	return result;
}

const order = (state: SandboxState, parent: string | null = null) =>
	state.blocks
		.filter((item) => item.parent_block_id === parent)
		.sort((left, right) => left.order_index - right.order_index)
		.map((item) => item.id);

describe("snapshotToSandbox", () => {
	it("maps the snapshot to the shapes the editor reads", () => {
		const state = snapshotToSandbox("tpl-1", "ver-1", snapshot);

		expect(state.page).toMatchObject({ id: PAGE, workspace_id: "template-demo-workspace-tpl-1", title: "Demo", canEdit: true });
		expect(state.blocks.every((item) => item.page_id === PAGE && item.row_id === null)).toBe(true);
		expect(state.databases[0]).toMatchObject({ id: "db-1", pageId: PAGE });
		expect(state.databases[0].properties[1]).toMatchObject({ isDefault: false, isHideable: true, options: [{ id: "opt-1", name: "Todo" }] });
		expect(state.views[0]).toMatchObject({ databaseId: "db-1", properties: [{ propertyId: "p-name", width: 200 }], sorts: [], filters: [] });
		expect(state.rows[0]).toMatchObject({ databaseId: "db-1", position: 1, values: [{ propertyId: "p-name", value: "Ship" }, { propertyId: "p-status", value: "opt-1" }] });
	});
});

describe("handleSandboxRequest", () => {
	const initial = () => snapshotToSandbox("tpl-1", "ver-1", snapshot);

	it("ignores requests that do not touch the demo", () => {
		const state = initial();
		expect(handleSandboxRequest(state, { method: "GET", path: "/auth/me" })).toBeNull();
		expect(handleSandboxRequest(state, { method: "GET", path: "/public/templates/tpl-1/versions/ver-1/preview" })).toBeNull();
	});

	it("serves the page and its blocks", () => {
		const state = initial();
		expect(run(state, "GET", `/page/${PAGE}`).data).toBe(state.page);
		expect((run(state, "GET", `/pageBlock/page/${PAGE}`).data as unknown[]).length).toBe(4);
	});

	it("creates a block after another one and shifts later siblings", () => {
		const { state, status, data } = run(initial(), "POST", "/pageBlock", {
			page_id: PAGE,
			after_block_id: "a",
			type: "HEADER",
			style_config: { level: 2 },
		});

		expect(status).toBe(201);
		expect(data).toMatchObject({ id: "new-1", type: "HEADER", order_index: 1 });
		expect(order(state)).toEqual(["a", "new-1", "b", "c", "db"]);
	});

	it("updates, moves, duplicates and deletes blocks", () => {
		let state = run(initial(), "PATCH", "/pageBlock/b", { content: { text: "edited" }, page_id: "ignored" }).state;
		expect(state.blocks.find((item) => item.id === "b")?.content).toEqual({ text: "edited" });

		state = run(state, "PATCH", "/pageBlock/c/move", { target_parent_block_id: null, target_order_index: 0 }).state;
		expect(order(state)).toEqual(["c", "a", "b", "db"]);

		state = run(state, "PATCH", "/pageBlock/b/move", { target_parent_block_id: "a", target_order_index: 0 }).state;
		expect(order(state)).toEqual(["c", "a", "db"]);
		expect(order(state, "a")).toEqual(["b"]);

		state = run(state, "POST", "/pageBlock/a/duplicate").state;
		expect(order(state)).toEqual(["c", "a", "new-1", "db"]);
		expect(order(state, "new-1")).toEqual(["new-2"]);

		state = run(state, "DELETE", "/pageBlock/a").state;
		expect(state.blocks.some((item) => item.id === "a" || item.id === "b")).toBe(false);
	});

	it("refuses to move a block into its own child", () => {
		const nested = run(initial(), "PATCH", "/pageBlock/b/move", { target_parent_block_id: "a", target_order_index: 0 }).state;
		expect(run(nested, "PATCH", "/pageBlock/a/move", { target_parent_block_id: "b", target_order_index: 0 }).status).toBe(404);
	});

	it("puts blocks in columns and unwraps the row when one column is left", () => {
		let state = run(initial(), "POST", "/pageBlock/columns", { page_id: PAGE, block_ids: ["a", "b"] }).state;
		const list = state.blocks.find((item) => item.type === "COLUMN_LIST")!;
		expect(order(state)).toEqual([list.id, "c", "db"]);
		expect(order(state, list.id)).toHaveLength(2);

		state = run(state, "DELETE", "/pageBlock/b").state;
		expect(state.blocks.some((item) => item.type === "COLUMN_LIST" || item.type === "COLUMN")).toBe(false);
		expect(order(state)).toEqual(["a", "c", "db"]);
	});

	it("creates a database with the default properties and a view", () => {
		const newId = sequentialIds();
		let result = run(initial(), "POST", `/pages/${PAGE}/databases`, { name: "Bugs", title_only: false }, newId);
		const database = result.data as { id: string; properties: { name: string }[] };
		expect(database.properties.map((property) => property.name)).toEqual(["Name", "Assignee", "Due date"]);

		result = run(result.state, "POST", `/databases/${database.id}/views`, { name: "Board", type: "BOARD" }, newId);
		expect(result.data).toMatchObject({ databaseId: database.id, type: "BOARD" });
		expect(run(result.state, "GET", `/databases/${database.id}/views`).data).toHaveLength(1);
	});

	it("edits rows, values, properties and options", () => {
		let state = run(initial(), "POST", "/databases/db-1/rows", { parentRowId: null }).state;
		expect(state.rows.map((row) => row.position)).toEqual([1, 2]);

		state = run(state, "PATCH", "/database-rows/row-1/values/p-name", { value: "Renamed" }).state;
		expect(state.rows[0].values.find((value) => value.propertyId === "p-name")?.value).toBe("Renamed");

		state = run(state, "DELETE", "/databases/db-1/properties/p-status/options/opt-1").state;
		expect(state.rows[0].values.some((value) => value.propertyId === "p-status")).toBe(false);

		state = run(state, "POST", "/databases/db-1/properties", { name: "Points", type: "NUMBER" }).state;
		expect(state.databases[0].properties.map((property) => property.name)).toEqual(["Name", "Status", "Points"]);

		state = run(state, "DELETE", "/databases/db-1/properties/p-status").state;
		expect(state.databases[0].properties.map((property) => property.name)).toEqual(["Name", "Points"]);
		expect(run(state, "DELETE", "/databases/db-1/properties/p-name").status).toBe(404);
	});

	it("stores view settings and adds missing view properties", () => {
		let state = run(initial(), "PATCH", "/databases/db-1/views/view-1/properties/p-status/visibility", { visible: false }).state;
		expect(state.views[0].properties.find((item) => item.propertyId === "p-status")).toMatchObject({ visible: false });

		state = run(state, "PATCH", "/databases/db-1/views/view-1/sorts", { sorts: [{ propertyId: "p-name", direction: "desc" }] }).state;
		state = run(state, "PATCH", "/databases/db-1/views/view-1/group", { propertyId: "p-status" }).state;
		expect(state.views[0]).toMatchObject({ sorts: [{ direction: "desc" }], groupBy: "p-status" });
	});

	it("duplicates a view with its settings at the end", () => {
		let state = run(initial(), "PATCH", "/databases/db-1/views/view-1/group", { propertyId: "p-status" }).state;
		const result = run(state, "POST", "/databases/db-1/views/view-1/duplicate", {}, sequentialIds());
		state = result.state;

		expect(result.status).toBe(201);
		expect(result.data).toMatchObject({ id: "new-1", name: "Table (copy)", position: "1" });
		expect(state.views[1]).toMatchObject({ groupBy: "p-status", properties: [{ id: "new-2", propertyId: "p-name", width: 200 }] });
		expect(state.views[0]).toMatchObject({ name: "Table", properties: [{ id: "vp-1" }] });
	});

	it("moves and deletes rows", () => {
		let state = run(initial(), "POST", "/databases/db-1/rows", {}, () => "row-2").state;
		state = run(state, "PATCH", "/database-rows/row-2/position", { previousRowId: null, nextRowId: "row-1" }).state;
		expect((run(state, "GET", "/databases/db-1/rows").data as { id: string }[]).map((row) => row.id)).toEqual(["row-2", "row-1"]);

		state = run(state, "DELETE", "/database-rows/row-1").state;
		expect(state.rows.map((row) => row.id)).toEqual(["row-2"]);
	});

	it("answers 404 for demo requests it does not support", () => {
		expect(run(initial(), "POST", "/databases/db-1/rows/import").status).toBe(404);
	});
});

describe("createSandboxAdapter", () => {
	const config = (method: string, url: string, data?: unknown) =>
		({ method, url, data, headers: {} }) as unknown as InternalAxiosRequestConfig;

	it("answers demo requests from the store without the network", async () => {
		let state: SandboxState | null = snapshotToSandbox("tpl-1", "ver-1", snapshot);
		const fallback = vi.fn();
		const adapter = createSandboxAdapter({ get: () => state, set: (next) => (state = next) }, fallback);

		const response = await adapter(config("patch", "/pageBlock/a", JSON.stringify({ content: { text: "x" } })));

		expect(response.data).toMatchObject({ statusCode: 200, data: { id: "a", content: { text: "x" } } });
		expect(state!.blocks.find((item) => item.id === "a")?.content).toEqual({ text: "x" });
		expect(fallback).not.toHaveBeenCalled();
	});

	it("blocks writes outside the demo and lets other reads through", async () => {
		const state = snapshotToSandbox("tpl-1", "ver-1", snapshot);
		const fallback = vi.fn().mockResolvedValue({ data: "passed" });
		const adapter = createSandboxAdapter({ get: () => state, set: () => {} }, fallback);

		await expect(adapter(config("post", "/attachments/upload/x"))).rejects.toBeInstanceOf(AxiosError);
		await expect(adapter(config("get", "/auth/me"))).resolves.toEqual({ data: "passed" });
		await expect(adapter(config("post", "/templates/tpl-1/purchases"))).resolves.toEqual({ data: "passed" });
		await expect(adapter(config("post", "/templates/purchases/p-1/checkout"))).resolves.toEqual({ data: "passed" });
		await expect(adapter(config("post", "/templates/tpl-1/versions/ver-1/use"))).resolves.toEqual({ data: "passed" });
		await expect(adapter(config("post", "/templates/tpl-1/purchases/extra"))).rejects.toBeInstanceOf(AxiosError);
		await expect(adapter(config("post", "/templates/tpl-1/versions/ver-1/use/extra"))).rejects.toBeInstanceOf(AxiosError);
		await expect(adapter(config("post", "/templates/tpl-1/versions/ver-1/publish"))).rejects.toBeInstanceOf(AxiosError);
		expect(fallback).toHaveBeenCalledTimes(4);
	});

	it("rejects unsupported demo requests with a 404 instead of calling the backend", async () => {
		const state = snapshotToSandbox("tpl-1", "ver-1", snapshot);
		const fallback = vi.fn();
		const adapter = createSandboxAdapter({ get: () => state, set: () => {} }, fallback);
		vi.spyOn(console, "warn").mockImplementation(() => {});

		const error = await adapter(config("get", `/page/${PAGE}/unknown`)).catch((caught) => caught);

		expect((error as AxiosError).response?.status).toBe(404);
		expect(fallback).not.toHaveBeenCalled();
	});
});
