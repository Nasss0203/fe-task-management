import React from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { TemplateBlock, TemplatePreview } from "@/entities/template/model/template.types";
import { TemplateSnapshotRenderer } from "@/features/template-preview";
import { parseCellDraft } from "@/features/template-preview/model/template-preview-cell";
import { useTemplatePreviewStore } from "@/features/template-preview/model/template-preview.store";

function block(id: string, order: number, type: string, content: Record<string, unknown>): TemplateBlock {
	return {
		id,
		version_id: "ver-1",
		parent_block_id: null,
		type,
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: order,
		content,
		style_config: {},
		data_config: type === "DATABASE_VIEW" ? { database_id: "db-1", view_id: "view-1" } : {},
		created_by: "u",
		is_open: true,
		created_at: "2026-11-24T00:00:00.000Z",
		updated_at: "2026-11-24T00:00:00.000Z",
	};
}

function property(id: string, name: string, type: string, position: string) {
	return {
		id,
		template_database_id: "db-1",
		name,
		type,
		is_default: type === "TITLE",
		is_hideable: type !== "TITLE",
		position,
		options: [],
	};
}

const snapshot = {
	template: { id: "tpl-1", name: "Demo" },
	version: { id: "ver-1" },
	blocks: [
		block("intro", 0, "TEXT", { text: "Hello" }),
		block("outro", 1, "TEXT", { text: "Bye" }),
		block("tasks", 2, "DATABASE_VIEW", {}),
	],
	databases: [
		{
			id: "db-1",
			version_id: "ver-1",
			name: "Release Tasks",
			properties: [
				property("p-name", "Name", "TITLE", "0"),
				property("p-points", "Story Points", "NUMBER", "1"),
			],
			views: [{ id: "view-1", template_database_id: "db-1", name: "Table", type: "TABLE", position: "0", properties: [] }],
			rows: [
				{
					id: "row-1",
					template_database_id: "db-1",
					values: [
						{ id: "v1", template_row_id: "row-1", template_property_id: "p-name", value: "Ship it" },
						{ id: "v2", template_row_id: "row-1", template_property_id: "p-points", value: 3 },
					],
				},
			],
		},
	],
} as unknown as TemplatePreview;

const store = () => useTemplatePreviewStore.getState();

function DemoHarness() {
	const preview = useTemplatePreviewStore((state) => state.preview)!;
	return (
		<TemplateSnapshotRenderer
			template={preview.template}
			blocks={preview.blocks}
			databases={preview.databases}
			mode='preview'
			onDatabaseValueChange={store().setRowValue}
			onBlockTextChange={store().setBlockText}
			onInsertTextBlockAfter={store().insertTextBlockAfter}
			onDeleteBlock={store().deleteBlock}
			onAddRow={store().addRow}
			onDeleteRow={store().deleteRow}
		/>
	);
}

const pointsOf = (rowId: string) =>
	store()
		.preview!.databases[0].rows.find((row) => row.id === rowId)
		?.values.find((value) => value.template_property_id === "p-points")?.value;

beforeEach(() => {
	store().clear();
	store().initialize("tpl-1", "ver-1", snapshot);
});

describe("template preview interactions", () => {
	it("saves edited block text to the store on blur", async () => {
		const user = userEvent.setup();
		render(<DemoHarness />);

		await user.click(screen.getByText("Hello"));
		const textbox = screen.getByRole("textbox", { name: "Block text" });
		await user.type(textbox, " world");
		await user.tab();

		expect(screen.getByText("Hello world")).toBeInTheDocument();
		expect(store().preview!.blocks.find((item) => item.id === "intro")?.content?.text).toBe("Hello world");
	});

	it("creates a focused empty block on Enter and removes it with Backspace", async () => {
		const user = userEvent.setup();
		render(<DemoHarness />);

		await user.click(screen.getByText("Hello"));
		await user.keyboard("{Enter}");

		const textbox = screen.getByRole("textbox", { name: "Block text" });
		expect(textbox).toHaveValue("");
		expect(textbox).toHaveFocus();
		expect(store().preview!.blocks).toHaveLength(4);

		await user.keyboard("{Backspace}");
		expect(store().preview!.blocks).toHaveLength(3);
		expect(screen.getByRole("textbox", { name: "Block text" })).toHaveValue("Hello");
	});

	it("saves a valid NUMBER cell and ignores text typed into it", async () => {
		const user = userEvent.setup();
		render(<DemoHarness />);

		await user.click(screen.getByRole("button", { name: "Edit Story Points" }));
		await user.clear(screen.getByRole("textbox", { name: "Story Points" }));
		await user.type(screen.getByRole("textbox", { name: "Story Points" }), "8{Enter}");
		expect(pointsOf("row-1")).toBe(8);

		await user.click(screen.getByRole("button", { name: "Edit Story Points" }));
		await user.clear(screen.getByRole("textbox", { name: "Story Points" }));
		await user.type(screen.getByRole("textbox", { name: "Story Points" }), "abc{Enter}");
		expect(pointsOf("row-1")).toBe(8);
	});

	it("adds and deletes rows", async () => {
		const user = userEvent.setup();
		render(<DemoHarness />);

		await user.click(screen.getByRole("button", { name: "New" }));
		expect(store().preview!.databases[0].rows).toHaveLength(2);
		expect(screen.getAllByRole("button", { name: "Delete row" })).toHaveLength(2);

		await user.click(screen.getAllByRole("button", { name: "Delete row" })[0]);
		expect(screen.queryByText("Ship it")).not.toBeInTheDocument();
		expect(store().preview!.databases[0].rows).toHaveLength(1);
	});

	it("renders no editing controls in readonly mode", () => {
		const preview = store().preview!;
		render(
			<TemplateSnapshotRenderer
				template={preview.template}
				blocks={preview.blocks}
				databases={preview.databases}
				mode='readonly'
				onBlockTextChange={store().setBlockText}
				onAddRow={store().addRow}
				onDeleteRow={store().deleteRow}
				onDatabaseValueChange={store().setRowValue}
			/>,
		);

		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "New" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Delete row" })).not.toBeInTheDocument();
	});
});

describe("parseCellDraft", () => {
	it("maps empty to null, rejects bad numbers and dates, keeps a later date end", () => {
		expect(parseCellDraft("NUMBER", "  ", 3)).toEqual({ ok: true, value: null });
		expect(parseCellDraft("NUMBER", "1,5", null)).toEqual({ ok: true, value: 1.5 });
		expect(parseCellDraft("NUMBER", "abc", 3)).toEqual({ ok: false });
		expect(parseCellDraft("DATE", "2026-11-02", { start: "2026-11-01", end: "2026-11-10" })).toEqual({
			ok: true,
			value: { start: "2026-11-02", end: "2026-11-10" },
		});
		expect(parseCellDraft("DATE", "2026-11-20", { start: "2026-11-01", end: "2026-11-10" })).toEqual({
			ok: true,
			value: { start: "2026-11-20" },
		});
		expect(parseCellDraft("DATE", "20/11/2026", null)).toEqual({ ok: false });
	});
});
