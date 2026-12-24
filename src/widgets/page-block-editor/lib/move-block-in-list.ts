import type { PageBlock } from "@/entities/page-block/model/page-block.types";

import type { BlockDropPlan } from "./plan-block-drop";

export function moveBlockInList(
	blocks: PageBlock[],
	{ blockId, parentId, index }: Extract<BlockDropPlan, { type: "move" }>,
): PageBlock[] {
	const moving = blocks.find((block) => block.id === blockId);
	if (!moving) return blocks;

	const siblings = blocks
		.filter(
			(block) =>
				block.id !== blockId && (block.parent_block_id ?? null) === parentId,
		)
		.sort((a, b) => a.order_index - b.order_index);
	siblings.splice(index, 0, moving);
	const orderById = new Map(siblings.map((block, order) => [block.id, order]));

	return blocks.map((block) => {
		const order = orderById.get(block.id);
		if (order === undefined) return block;
		return { ...block, parent_block_id: parentId, order_index: order };
	});
}
