"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { pageKeys } from "./page.queries";

const PAGE_TREE_REFRESH_EVENTS = new Set<string>([
	"page.tree-changed",
	REALTIME_RESYNC,
]);

export function usePageTreeRealtime(workspaceId?: string, userId?: string) {
	const queryClient = useQueryClient();

	const refresh = (refetchType?: "none") => {
		if (!workspaceId) return;

		for (const queryKey of [
			pageKeys.byWorkspace(workspaceId),
			pageKeys.favorites(workspaceId),
			pageKeys.recentVisits(workspaceId),
			pageKeys.trash(workspaceId),
			["pages", "detail"],
		]) {
			void queryClient.invalidateQueries({ queryKey, refetchType });
		}
	};

	useRealtimeRoom(workspaceId ? `workspace:${workspaceId}` : null, (event) => {
		if (PAGE_TREE_REFRESH_EVENTS.has(event.type)) refresh();
	}, () => refresh("none"));

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (event.type === "page.tree-changed") refresh();
	});
}
