import { beforeEach, describe, expect, it } from "vitest";

import type { TemplateBlock, TemplatePreview } from "@/entities/template/model/template.types";
import { useTemplatePreviewStore } from "@/features/template-preview/model/template-preview.store";

function block(id: string, order: number, parent: string | null = null, text = id): TemplateBlock {
	return {
		id,
		version_id: "ver-1",
		parent_block_id: parent,
		type: "TEXT",
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: order,
		content: { text },
		style_config: {},
		data_config: {},
		created_by: "u",
		is_open: true,
		created_at: "2026-11-24T00:00:00.000Z",
		updated_at: "2026-11-24T00:00:00.000Z",
	};
}

const snapshot = {
	template: { id: "tpl-1", name: "Demo" },
	version: { id: "ver-1" },
	blocks: [block("a", 0), block("b", 1), block("c", 2), block("toggle", 3), block("child", 0, "toggle")],
	databases: [
		{
			id: "db-1",
			version_id: "ver-1",
			name: "Tasks",
			properties: [],
			views: [],
			rows: [{ id: "row-1", template_database_id: "db-1", values: [] }],
		},
	],
} as unknown as TemplatePreview;

const store = () => useTemplatePreviewStore.getState();
const blocks = () => store().preview!.blocks;
const textOf = (id: string) => blocks().find((item) => item.id === id)?.content?.text;

beforeEach(() => {
	store().clear();
	store().initialize("tpl-1", "ver-1", snapshot);
});

describe("template preview store", () => {
	it("edits block text and resets to the original snapshot", () => {
		store().setBlockText("b", "changed");
		expect(textOf("b")).toBe("changed");

		store().reset();
		expect(textOf("b")).toBe("b");
	});

	it("inserts an empty text block right after a block and shifts later siblings", () => {
		const id = store().insertTextBlockAfter("a")!;
		const order = (blockId: string) => blocks().find((item) => item.id === blockId)!.order_index;

		expect(id).toMatch(/^preview-block:/);
		expect(textOf(id)).toBe("");
		expect([order("a"), order(id), order("b"), order("c"), order("toggle")]).toEqual([0, 1, 2, 3, 4]);
		expect(order("child")).toBe(0);
	});

	it("deletes a block and returns the block to focus next", () => {
		expect(store().deleteBlock("c")).toBe("b");
		expect(textOf("c")).toBeUndefined();
		expect(store().deleteBlock("a")).toBeNull();
		expect(store().deleteBlock("child")).toBe("toggle");
	});

	it("does not delete a block that still has children", () => {
		expect(store().deleteBlock("toggle")).toBeNull();
		expect(textOf("toggle")).toBe("toggle");
	});

	it("adds and deletes rows only in the preview copy", () => {
		const rowId = store().addRow("db-1")!;
		const rows = () => store().preview!.databases[0].rows.map((row) => row.id);

		expect(rows()).toEqual(["row-1", rowId]);

		store().deleteRow("db-1", "row-1");
		expect(rows()).toEqual([rowId]);
		expect(store().initialSnapshot!.databases[0].rows).toHaveLength(1);
		expect(store().addRow("missing")).toBeNull();
	});
});
