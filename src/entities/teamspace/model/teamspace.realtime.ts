"use client";

import { useQueryClient } from "@tanstack/react-query";

import { pageKeys } from "@/entities/page/model/page.queries";
import {
	REALTIME_RESYNC,
	type RealtimeEvent,
	useRealtimeRoom,
} from "@/shared/realtime";

import { teamspaceKeys } from "./teamspace.queries";

export const TEAMSPACE_CHANGED = "teamspace.changed";

const TEAMSPACE_REFRESH_EVENTS = new Set<string>([
	TEAMSPACE_CHANGED,
	REALTIME_RESYNC,
]);

export function useTeamspaceRealtime(workspaceId?: string, userId?: string) {
	const queryClient = useQueryClient();

	const invalidate = (refetchType?: "none") => {
		if (!workspaceId) return;

		for (const queryKey of [
			teamspaceKeys.all,
			pageKeys.byWorkspace(workspaceId),
		]) {
			void queryClient.invalidateQueries({ queryKey, refetchType });
		}
	};

	const refresh = (event: RealtimeEvent) => {
		if (TEAMSPACE_REFRESH_EVENTS.has(event.type)) invalidate();
	};

	useRealtimeRoom(
		workspaceId ? `workspace:${workspaceId}` : null,
		refresh,
		() => invalidate("none"),
	);
	useRealtimeRoom(userId ? `user:${userId}` : null, refresh);
}
