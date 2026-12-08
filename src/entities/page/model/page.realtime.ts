"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { pageKeys } from "./page.queries";

const PAGE_TREE_REFRESH_EVENTS = new Set<string>([
	"page.tree-changed",
	REALTIME_RESYNC,
]);

export function usePageTreeRealtime(workspaceId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(workspaceId ? `workspace:${workspaceId}` : null, (event) => {
		if (!workspaceId || !PAGE_TREE_REFRESH_EVENTS.has(event.type)) {
			return;
		}

		for (const queryKey of [
			pageKeys.byWorkspace(workspaceId),
			pageKeys.favorites(workspaceId),
			pageKeys.recentVisits(workspaceId),
			pageKeys.trash(workspaceId),
			["pages", "detail"],
		]) {
			void queryClient.invalidateQueries({ queryKey });
		}
	});
}
