import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { PageBlockEditorProvider } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { CalloutBlockEditor } from "@/widgets/page-block-renderer/ui/callout-block-editor";
import { HeadingBlockEditor } from "@/widgets/page-block-renderer/ui/heading-block-editor";
import { ListBlockEditor } from "@/widgets/page-block-renderer/ui/list-block-editor";
import { QuoteBlockEditor } from "@/widgets/page-block-renderer/ui/quote-block-editor";
import { TextBlockEditor } from "@/widgets/page-block-renderer/ui/text-block-editor";
import { TodoBlockEditor } from "@/widgets/page-block-renderer/ui/todo-block-editor";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const EDITORS = [
	[PageBlockType.TEXT, TextBlockEditor],
	[PageBlockType.HEADER, HeadingBlockEditor],
	[PageBlockType.BULLETED_LIST, ListBlockEditor],
	[PageBlockType.TODO, TodoBlockEditor],
	[PageBlockType.QUOTE, QuoteBlockEditor],
	[PageBlockType.CALLOUT, CalloutBlockEditor],
] as const;

function makeBlock(type: PageBlockType, text: string): PageBlockNode {
	return {
		id: "block-1",
		page_id: "page-1",
		parent_block_id: null,
		row_id: null,
		type,
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: 0,
		content: { text },
		style_config: {},
		data_config: {},
		created_by: "me",
		is_open: true,
		created_at: "2026-12-23T00:00:00.000Z",
		updated_at: "2026-12-23T00:00:00.000Z",
		deleted_at: null,
		deleted_by: null,
		children: [],
	};
}

function edit(
	Editor: (typeof EDITORS)[number][1],
	type: PageBlockType,
	text: string,
	caret: number,
) {
	renderWithClient(
		<PageBlockEditorProvider orderedBlockIds={["block-1"]}>
			<Editor block={makeBlock(type, text)} shareToken='share-token' />
		</PageBlockEditorProvider>,
	);
	const field = screen.getByRole<HTMLTextAreaElement>("textbox");
	act(() => field.focus());
	field.setSelectionRange(caret, caret);
	return field;
}

const textOf = (call: unknown[]) =>
	(call[1] as { content: { text: string } }).content.text;

beforeEach(() => {
	vi.resetAllMocks();
	http.patch.mockImplementation(async (_url: string, input: object) => ({
		data: { data: { ...makeBlock(PageBlockType.TEXT, ""), ...input } },
	}));
	http.post.mockImplementation(async (_url: string, input: object) => ({
		data: { data: { ...makeBlock(PageBlockType.TEXT, ""), ...input, id: "block-2" } },
	}));
});

describe.each(EDITORS)("%s block", (type, Editor) => {
	const source = "***~~[`Giới thiệu`](bg:gray)~~***";

	it("hides the syntax while editing and saves nothing without a change", () => {
		const field = edit(Editor, type, source, 4);

		expect(field).toHaveValue("Giới thiệu");
		expect(document.body).not.toHaveTextContent(/\*|~|bg:/);
		fireEvent.blur(field);

		expect(http.patch).not.toHaveBeenCalled();
	});

	it("keeps the formatting on both sides of Enter", async () => {
		const user = userEvent.setup();
		edit(Editor, type, "**Giới thiệu** app", 5);

		await user.keyboard("{Enter}");

		await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
		expect(textOf(http.patch.mock.calls[0])).toBe("**Giới **");
		expect(textOf(http.post.mock.calls[0])).toBe("**thiệu** app");
	});
});

describe("TextBlockEditor shortcuts", () => {
	it("keeps the formatting after a Markdown prefix", async () => {
		const user = userEvent.setup();
		edit(TextBlockEditor, PageBlockType.TEXT, "**Giới** thiệu", 0);

		await user.keyboard("## ");

		await waitFor(() => expect(http.patch).toHaveBeenCalled());
		expect(http.patch.mock.calls[0][1]).toMatchObject({
			type: PageBlockType.HEADER,
			content: { text: "**Giới** thiệu" },
		});
	});

	it("puts only the readable text in a code block", async () => {
		const user = userEvent.setup();
		edit(TextBlockEditor, PageBlockType.TEXT, "[2](color:red) \\* 3 \\* 4", 0);

		await user.keyboard("```");

		await waitFor(() => expect(http.patch).toHaveBeenCalled());
		expect(http.patch.mock.calls[0][1]).toMatchObject({
			type: PageBlockType.CODE,
			content: { text: "2 * 3 * 4" },
		});
	});
});
