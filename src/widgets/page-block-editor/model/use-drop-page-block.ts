"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/shared/lib/api-error-message";

import { pageBlockApi } from "@/entities/page-block/api/page-block.api";
import { usePageBlockRowId } from "@/entities/page-block/model/page-block-row-scope";
import { blockListKey } from "@/entities/page-block/model/page-block.mutations";
import {
	PageBlockType,
	type PageBlock,
} from "@/entities/page-block/model/page-block.types";

import { moveBlockInList } from "../lib/move-block-in-list";
import type { BlockDropPlan } from "../lib/plan-block-drop";

/** Runs the API calls of one drop, then refreshes the page (or task) blocks once. */
export function useDropPageBlock(pageId: string, shareToken?: string) {
	const t = useTranslations("blocks");
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	const blocksKey = blockListKey(pageId, shareToken, rowId);
	const mutationKey = [...blocksKey, "drop"];
	const isLastPendingDrop = () =>
		queryClient.isMutating({ mutationKey, exact: true }) === 1;

	const move = (blockId: string, parentId: string | null, index: number) =>
		pageBlockApi.move(
			blockId,
			{ target_parent_block_id: parentId, target_order_index: index },
			shareToken,
		);

	return useMutation({
		mutationKey,
		scope: { id: mutationKey.join(":") },
		mutationFn: async (plan: BlockDropPlan) => {
			switch (plan.type) {
				case "move":
					await move(plan.blockId, plan.parentId, plan.index);
					return;

				case "add-column": {
					// A new column is added last, moved to its place, then given the block.
					const column = await pageBlockApi.create(
						{
							page_id: pageId,
							row_id: rowId,
							parent_block_id: plan.columnListId,
							type: PageBlockType.COLUMN,
							style_config: { width_ratio: plan.widthRatio },
						},
						shareToken,
					);
					await move(column.id, plan.columnListId, plan.columnIndex);
					await move(plan.blockId, column.id, 0);
				}
			}
		},

		onMutate: async (plan) => {
			if (plan.type !== "move") return undefined;
			await queryClient.cancelQueries({ queryKey: blocksKey, exact: true });
			const previous = queryClient.getQueryData<PageBlock[]>(blocksKey);
			queryClient.setQueryData<PageBlock[]>(blocksKey, (blocks) =>
				blocks ? moveBlockInList(blocks, plan) : blocks,
			);
			return { previous };
		},

		// Partial drops (a failed later call) still changed the page: always refetch.
		onSettled: async () => {
			if (!isLastPendingDrop()) return;
			await queryClient.invalidateQueries({ queryKey: blocksKey, exact: true });
		},
		// The server says why (e.g. a full column row), which beats a generic retry.
		onError: (error, _plan, context) => {
			if (context?.previous && isLastPendingDrop()) {
				queryClient.setQueryData(blocksKey, context.previous);
			}
			toast.error(getApiErrorMessage(error, t("moveFailed")));
		},
	});
}
