import type { CollisionDetection } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";

import type { PageBlock } from "@/entities/page-block/model/page-block.types";
import { boardDropTarget } from "@/widgets/database-view/lib/board-drop-target";
import { blockUnderPointer } from "@/widgets/page-block-editor/lib/block-under-pointer";
import { moveBlockInList } from "@/widgets/page-block-editor/lib/move-block-in-list";

type Args = Parameters<CollisionDetection>[0];
type Target = {
	id: string;
	box: [left: number, top: number, width: number, height: number];
	data?: Record<string, unknown>;
};

const rectOf = ([left, top, width, height]: Target["box"]) => ({
	left,
	top,
	width,
	height,
	right: left + width,
	bottom: top + height,
});

const detect = (
	detection: CollisionDetection,
	targets: Target[],
	point: { x: number; y: number } | null,
	active = "dragged",
	collisionBox: Target["box"] = [0, 0, 0, 0],
) =>
	detection({
		active: { id: active },
		collisionRect: rectOf(collisionBox),
		droppableContainers: targets.map(({ id, data }) => ({
			id,
			data: { current: data },
		})),
		droppableRects: new Map(targets.map(({ id, box }) => [id, rectOf(box)])),
		pointerCoordinates: point,
	} as unknown as Args)[0]?.id;

describe("board drop target", () => {
	const card = (id: string, columnId: string, left: number, top: number): Target => ({
		id,
		box: [left, top, 100, 40],
		data: { type: "card", columnId },
	});
	const board: Target[] = [
		{ id: "todo", box: [0, 0, 120, 200], data: { type: "column" } },
		{ id: "doing", box: [140, 0, 120, 100], data: { type: "column" } },
		{ id: "done", box: [280, 0, 120, 60], data: { type: "column" } },
		card("a", "todo", 10, 40),
		card("b", "todo", 10, 88),
		card("c", "todo", 10, 136),
		card("d", "doing", 150, 40),
	];
	const at = (x: number, y: number, active?: string) =>
		detect(boardDropTarget, board, { x, y }, active);

	it.each([
		["the top half of a card", 50, 95, "b"],
		["the bottom half of a card", 50, 120, "c"],
		["the gap between two cards", 50, 84, "b"],
		["the column header", 50, 5, "a"],
		["the bottom half of the last card", 50, 170, "todo"],
		["below the last card", 50, 195, "todo"],
		["far below a short column", 200, 900, "doing"],
		["an empty column", 300, 30, "done"],
		["the space between columns", 128, 45, "a"],
		["the right of the board", 900, 30, "done"],
	])("reads %s", (_name, x, y, expected) => {
		expect(at(x, y)).toBe(expected);
	});

	it("skips the dragged card, so its own place means the next card", () => {
		expect(at(50, 95, "b")).toBe("c");
		expect(at(50, 145, "c")).toBe("todo");
	});

	it("uses the middle of the card for a keyboard drag", () => {
		expect(detect(boardDropTarget, board, null, "a", [150, 60, 100, 40])).toBe("doing");
		expect(detect(boardDropTarget, board, null, "a", [150, 10, 100, 40])).toBe("d");
	});

	it("finds nothing without columns", () => {
		expect(detect(boardDropTarget, [], { x: 0, y: 0 })).toBeUndefined();
	});
});

describe("block under the pointer", () => {
	const blocks: Target[] = [
		{ id: "a", box: [0, 0, 300, 28] },
		{ id: "toggle", box: [0, 36, 300, 92] },
		{ id: "t1", box: [30, 68, 270, 28] },
		{ id: "t2", box: [30, 100, 270, 28] },
		{ id: "b", box: [0, 136, 300, 28] },
	];
	const at = (x: number, y: number) => detect(blockUnderPointer, blocks, { x, y });

	it("always has a block, also in the gaps", () => {
		for (let y = 0; y <= 164; y++) expect(at(100, y)).toBeDefined();
	});

	it("takes the nearest block in a gap and the deepest one inside a toggle", () => {
		expect(at(100, 30)).toBe("a");
		expect(at(100, 34)).toBe("toggle");
		expect(at(100, 50)).toBe("toggle");
		expect(at(100, 97)).toBe("t1");
	});

	it("has none outside the blocks or without a pointer", () => {
		expect(at(400, 10)).toBeUndefined();
		expect(at(100, 300)).toBeUndefined();
		expect(detect(blockUnderPointer, blocks, null)).toBeUndefined();
	});
});

describe("moving a block in the list", () => {
	const block = (id: string, parent: string | null, order: number) =>
		({ id, parent_block_id: parent, order_index: order }) as PageBlock;
	const blocks = [
		block("c", null, 7),
		block("a", null, 0),
		block("b", null, 3),
		block("t1", "b", 0),
		block("t2", "b", 1),
	];
	const childrenOf = (list: PageBlock[], parent: string | null) =>
		list
			.filter((item) => item.parent_block_id === parent)
			.sort((x, y) => x.order_index - y.order_index)
			.map((item) => item.id);

	it.each([
		["to the start", "c", null, 0, ["c", "a", "b"], ["t1", "t2"]],
		["to the end", "a", null, 2, ["b", "c", "a"], ["t1", "t2"]],
		["into another block", "a", "b", 1, ["b", "c"], ["t1", "a", "t2"]],
		["out of its block", "t2", null, 1, ["a", "t2", "b", "c"], ["t1"]],
	])("moves it %s", (_name, blockId, parentId, index, roots, children) => {
		const moved = moveBlockInList(blocks, { type: "move", blockId, parentId, index });
		expect(childrenOf(moved, null)).toEqual(roots);
		expect(childrenOf(moved, "b")).toEqual(children);
	});

	it("keeps the list when the block is gone", () => {
		expect(
			moveBlockInList(blocks, { type: "move", blockId: "x", parentId: null, index: 0 }),
		).toBe(blocks);
	});
});
