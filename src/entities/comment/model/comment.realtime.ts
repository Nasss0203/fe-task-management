"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { commentKeys } from "./comment.queries";

export function useCommentsRealtime(pageId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(pageId ? `page:${pageId}` : null, (event) => {
		if (!pageId) return;

		if (event.type === REALTIME_RESYNC) {
			void queryClient.invalidateQueries({ queryKey: commentKeys.all });
			return;
		}

		if (event.type !== "comment.changed") return;
		const { targetType, targetId } = event.payload;
		if (typeof targetId !== "string" || (
			targetType !== "PAGE" && targetType !== "PAGE_BLOCK" && targetType !== "DATABASE_ROW"
		)) return;

		void queryClient.invalidateQueries({
			queryKey: commentKeys.target({ type: targetType, id: targetId }),
		});
		void queryClient.invalidateQueries({ queryKey: commentKeys.blockCounts(pageId) });
	}, () => {
		void queryClient.invalidateQueries({
			queryKey: commentKeys.all,
			refetchType: "none",
		});
	});
}
