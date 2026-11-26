import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { DatabaseMentionTitlesContext } from "@/entities/page-block/ui/page-mention-chip";
import { ReadOnlyRichText } from "@/entities/page-block/ui/read-only-block-content";
import { PageBlockEditorProvider } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { PageBlockList } from "@/widgets/page-block-editor/ui/page-block-list";
import { TextBlockEditor } from "@/widgets/page-block-renderer/ui/text-block-editor";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const TASKS = "66666666-6666-4666-8666-666666666666";
const PLAN_DB = "77777777-7777-4777-8777-777777777777";
const SECRET = "88888888-8888-4888-8888-888888888888";

function textBlock(text: string): PageBlockNode {
	return {
		id: "block-1",
		page_id: "page-1",
		parent_block_id: null,
		row_id: null,
		type: PageBlockType.TEXT,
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
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
		deleted_at: null,
		deleted_by: null,
		children: [],
	};
}

function renderEditor(block: PageBlockNode) {
	return renderWithClient(
		<PageBlockEditorProvider orderedBlockIds={[block.id]}>
			<TextBlockEditor block={block} />
		</PageBlockEditorProvider>,
	);
}

beforeEach(() => {
	vi.resetAllMocks();
	http.get.mockImplementation(async (url: string, config?: { params?: { ids?: string } }) => {
		if (url === "/page/page-1") {
			return { data: { data: { id: "page-1", workspace_id: "ws-1", title: "Here" } } };
		}
		if (url === "/page/page-1/mention-candidates") return { data: { data: [] } };
		if (url === "/page/workspace/ws-1/search") return { data: { data: [] } };
		if (url === "/page/workspace/ws-1/databases") {
			return {
				data: {
					data: [
						{ id: TASKS, pageId: "page-2", name: "Release Tasks", deletedAt: null },
						{ id: PLAN_DB, pageId: "page-3", name: "Kế hoạch quý", deletedAt: null },
					],
				},
			};
		}
		if (url === "/page/workspace/ws-1/database-mention-titles") {
			const names: Record<string, unknown> = {
				[TASKS]: { databaseId: TASKS, name: "Release Tasks V2", pageId: "page-2" },
			};
			const ids = (config?.params?.ids ?? "").split(",");
			return { data: { data: Object.fromEntries(ids.map((id) => [id, names[id] ?? null])) } };
		}
		throw new Error("Unexpected GET " + url);
	});
	http.patch.mockImplementation(async (_url: string, input: { content: unknown }) => ({
		data: { data: { ...textBlock(""), content: input.content } },
	}));
});

describe("ReadOnlyRichText database mentions", () => {
	it("links a readable database by its current name and hides the others", () => {
		const { unmount } = renderWithClient(
			<DatabaseMentionTitlesContext.Provider
				value={{
					[TASKS]: { databaseId: TASKS, name: "Release Tasks V2", pageId: "page-2" },
					[SECRET]: null,
				}}
			>
				<ReadOnlyRichText text={`See @[database](database:${TASKS}) and @[database](database:${SECRET})`} />
			</DatabaseMentionTitlesContext.Provider>,
		);

		expect(screen.getByRole("link", { name: "Release Tasks V2" })).toHaveAttribute("href", `/database/${TASKS}`);
		expect(screen.getByText("No access")).toBeInTheDocument();
		expect(screen.queryByText(/database:/)).toBeNull();
		unmount();

		renderWithClient(<ReadOnlyRichText text={`See @[database](database:${TASKS})`} />);
		expect(screen.getByText("No access")).toBeInTheDocument();
	});
});

describe("PageBlockList database mentions", () => {
	it("loads database names for a viewer", async () => {
		renderWithClient(
			<PageBlockList
				pageId='page-1'
				canEdit={false}
				blocks={[textBlock(`See @[database](database:${TASKS}) and @[database](database:${SECRET})`)]}
			/>,
		);

		expect(await screen.findByRole("link", { name: /Release Tasks V2/ })).toHaveAttribute(
			"href",
			`/database/${TASKS}`,
		);
		expect(screen.getByText("No access")).toBeInTheDocument();
	});

	it("does not look names up on a shared link", () => {
		renderWithClient(
			<PageBlockList
				pageId='page-1'
				canEdit={false}
				shareToken='share-token'
				blocks={[textBlock(`See @[database](database:${TASKS})`)]}
			/>,
		);

		expect(screen.getByText("No access")).toBeInTheDocument();
		expect(http.get).not.toHaveBeenCalledWith(
			"/page/workspace/ws-1/database-mention-titles",
			expect.anything(),
		);
	});
});

describe("TextBlockEditor database mentions", () => {
	it("suggests databases by name without accents and saves the pick as a token", async () => {
		const user = userEvent.setup();
		renderEditor(textBlock(""));

		const textarea = screen.getByRole("combobox");
		await user.type(textarea, "See @ke");

		await waitFor(() => {
			expect(screen.getByText("Databases")).toBeInTheDocument();
			expect(screen.getAllByRole("option")).toHaveLength(1);
		});

		await user.keyboard("{Enter}");
		expect(textarea).toHaveValue("See @Kế hoạch quý ");

		fireEvent.blur(textarea);
		await waitFor(() =>
			expect(http.patch).toHaveBeenCalledWith(
				"/pageBlock/block-1",
				{ content: { text: `See @[database](database:${PLAN_DB}) ` } },
				expect.anything(),
			),
		);
	});

	it("shows the current name of a saved database mention and keeps the token unchanged", async () => {
		renderEditor(textBlock(`See @[database](database:${TASKS}) and @[database](database:${SECRET})`));

		const textarea = screen.getByRole("combobox");
		await waitFor(() =>
			expect(textarea).toHaveValue(`See @Release Tasks V2 and @[database](database:${SECRET})`),
		);

		fireEvent.blur(textarea);
		expect(http.patch).not.toHaveBeenCalled();
	});
});
