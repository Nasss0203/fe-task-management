import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { useMemo, type ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	buildPageBlockTree,
	type PageBlockNode,
} from "@/entities/page-block/lib/build-page-block-tree";
import { pageBlockKeys } from "@/entities/page-block/model/page-block.queries";
import { PageBlockType, type PageBlock } from "@/entities/page-block/model/page-block.types";
import { BlockDragProvider } from "@/widgets/page-block-editor/ui/block-drag-provider";
import { PageBlockEditorProvider } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { PageBlockEditorRow } from "@/widgets/page-block-editor/ui/page-block-editor-row";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	toastError: vi.fn(),
	blockRendered: vi.fn(),
	move: vi.fn(),
	create: vi.fn(),
	getByPage: vi.fn(),
	drag: {} as Record<string, ((event: unknown) => void) | undefined>,
}));

vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("@/entities/page-block/api/page-block.api", () => ({
	pageBlockApi: { move: mocks.move, create: mocks.create, getByPage: mocks.getByPage },
}));
vi.mock("@/widgets/page-comments/ui/block-comments-button", () => ({
	BlockCommentsButton: () => null,
}));
vi.mock("@/widgets/page-block/ui/page-block-renderer", () => ({
	PageBlockRenderer: ({ block }: { block: PageBlock }) => {
		mocks.blockRendered(block.id);
		return <p>{block.id}</p>;
	},
}));
vi.mock("@/widgets/page-block-renderer/ui/column-list-block-editor", () => ({
	ColumnListBlockEditor: ({ block }: { block: PageBlockNode }) =>
		block.children
			.flatMap((column) => column.children)
			.map((child) => <PageBlockEditorRow key={child.id} block={child} />),
}));
vi.mock("@dnd-kit/core", async (importOriginal) => {
	const original = await importOriginal<typeof import("@dnd-kit/core")>();
	return {
		...original,
		DndContext: (props: ComponentProps<typeof original.DndContext>) => {
			mocks.drag = props as unknown as typeof mocks.drag;
			return <original.DndContext {...props} />;
		},
	};
});

const block = (id: string, order: number) =>
	({
		id,
		page_id: "page-1",
		parent_block_id: null,
		type: PageBlockType.TEXT,
		content: { text: id },
		style_config: null,
		order_index: order,
	}) as unknown as PageBlock;

let serverOrder: string[];

function Editor() {
	const { data = [] } = useQuery({
		queryKey: pageBlockKeys.byPage("page-1"),
		queryFn: () => mocks.getByPage() as Promise<PageBlock[]>,
	});
	const blocks = useMemo(() => buildPageBlockTree(data), [data]);
	return (
		<PageBlockEditorProvider orderedBlockIds={blocks.map(({ id }) => id)}>
			<BlockDragProvider pageId='page-1' blocks={blocks}>
				{blocks.map((item) => (
					<PageBlockEditorRow key={item.id} block={item} />
				))}
			</BlockDragProvider>
		</PageBlockEditorProvider>
	);
}

const order = () =>
	screen.getAllByText(/^[a-d]$/, { selector: "p" }).map((item) => item.textContent);

const fire = (name: string, event: unknown = {}) =>
	act(async () => mocks.drag[name]?.(event));

const moveOver = (active: string, over: string, y: number, x = 0) =>
	fire("onDragMove", {
		active: { id: active },
		over: { id: over, rect: { left: 0, top: 0, width: 100, height: 40 } },
		activatorEvent: { clientX: 50, clientY: 0 },
		delta: { x, y },
	});

async function dropOn(active: string, over: string, y: number) {
	await fire("onDragStart", { active: { id: active } });
	await moveOver(active, over, y);
	await fire("onDragEnd");
}

function deferred() {
	let resolve!: () => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<void>((done, fail) => {
		resolve = done;
		reject = fail;
	});
	return { promise, resolve, reject };
}

beforeEach(async () => {
	vi.clearAllMocks();
	serverOrder = ["a", "b", "c", "d"];
	mocks.getByPage.mockImplementation(async () => serverOrder.map(block));
	mocks.move.mockResolvedValue(undefined);
	renderWithClient(<Editor />);
	await screen.findByText("a", { selector: "p" });
});

describe("dragging a block", () => {
	it("shows the line without drawing the blocks again", async () => {
		await fire("onDragStart", { active: { id: "a" } });
		mocks.blockRendered.mockClear();
		for (const [over, y] of [["c", 5], ["c", 8], ["c", 30], ["d", 30]] as const) {
			await moveOver("a", over, y);
		}
		expect(document.querySelector("#block-d .bg-primary")).toBeInTheDocument();
		expect(document.querySelectorAll(".bg-primary")).toHaveLength(1);
		expect(mocks.blockRendered).not.toHaveBeenCalled();
	});

	it.each([
		["left", -48, 5, 1],
		["right", 48, 30, 2],
	])("only reorders at the %s edge of a plain block", async (_side, x, y, index) => {
		await fire("onDragStart", { active: { id: "a" } });
		await moveOver("a", "c", y, x);
		await fire("onDragEnd");
		await waitFor(() =>
			expect(mocks.move).toHaveBeenCalledWith(
				"a",
				{ target_parent_block_id: null, target_order_index: index },
				undefined,
			),
		);
		expect(mocks.create).not.toHaveBeenCalled();
	});

	it("adds a column at the edge of a block that is in a column row", async () => {
		mocks.create.mockResolvedValue({ id: "new-column" });
		mocks.getByPage.mockResolvedValue([
			block("a", 0),
			{ ...block("row", 1), type: PageBlockType.COLUMN_LIST },
			{ ...block("col1", 0), type: PageBlockType.COLUMN, parent_block_id: "row" },
			{ ...block("col2", 1), type: PageBlockType.COLUMN, parent_block_id: "row" },
			{ ...block("b", 0), parent_block_id: "col1" },
			{ ...block("c", 0), parent_block_id: "col2" },
		]);
		cleanup();
		renderWithClient(<Editor />);
		await screen.findByText("c", { selector: "p" });
		await fire("onDragStart", { active: { id: "a" } });
		await moveOver("a", "b", 20, 48);
		await fire("onDragEnd");
		await waitFor(() => expect(mocks.move).toHaveBeenCalledTimes(2));
		expect(mocks.create.mock.calls[0][0]).toMatchObject({
			parent_block_id: "row",
			type: PageBlockType.COLUMN,
		});
		expect(mocks.move.mock.calls.map(([id, input]) => [id, input.target_parent_block_id])).toEqual([
			["new-column", "row"],
			["a", "new-column"],
		]);
	});

	it("puts the block in its new place before the server answers", async () => {
		const request = deferred();
		mocks.move.mockReturnValue(request.promise);
		await dropOn("a", "c", 30);
		await waitFor(() => expect(order()).toEqual(["b", "c", "a", "d"]));
		expect(mocks.getByPage).toHaveBeenCalledTimes(1);

		serverOrder = ["b", "c", "a", "d"];
		await act(async () => request.resolve());
		await waitFor(() => expect(mocks.getByPage).toHaveBeenCalledTimes(2));
		expect(order()).toEqual(["b", "c", "a", "d"]);
	});

	it("puts the block back and says why when the server refuses", async () => {
		const request = deferred();
		mocks.move.mockReturnValue(request.promise);
		mocks.getByPage.mockReturnValueOnce(new Promise(() => undefined));
		await dropOn("a", "c", 30);
		await waitFor(() => expect(order()).toEqual(["b", "c", "a", "d"]));
		await act(async () => request.reject(new Error("Forbidden")));
		await waitFor(() => expect(order()).toEqual(["a", "b", "c", "d"]));
		expect(mocks.toastError).toHaveBeenCalledOnce();
	});

	it("keeps two quick drops in place, sends them in order and reloads once", async () => {
		const [first, second] = [deferred(), deferred()];
		mocks.move
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		await dropOn("a", "c", 30);
		await waitFor(() => expect(order()).toEqual(["b", "c", "a", "d"]));
		await dropOn("d", "b", 5);
		await waitFor(() => expect(order()).toEqual(["d", "b", "c", "a"]));
		expect(mocks.move).toHaveBeenCalledTimes(1);

		await act(async () => first.resolve());
		await waitFor(() => expect(mocks.move).toHaveBeenCalledTimes(2));
		expect(mocks.move.mock.calls.map(([id, input]) => [id, input.target_order_index])).toEqual([
			["a", 2],
			["d", 0],
		]);
		expect(mocks.getByPage).toHaveBeenCalledTimes(1);
		expect(order()).toEqual(["d", "b", "c", "a"]);

		serverOrder = ["d", "b", "c", "a"];
		await act(async () => second.resolve());
		await waitFor(() => expect(mocks.getByPage).toHaveBeenCalledTimes(2));
		expect(order()).toEqual(["d", "b", "c", "a"]);
	});
});
