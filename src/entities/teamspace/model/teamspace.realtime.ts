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

	const refresh = (event: RealtimeEvent) => {
		if (!workspaceId || !TEAMSPACE_REFRESH_EVENTS.has(event.type)) return;

		void queryClient.invalidateQueries({ queryKey: teamspaceKeys.all });
		void queryClient.invalidateQueries({
			queryKey: pageKeys.byWorkspace(workspaceId),
		});
	};

	useRealtimeRoom(workspaceId ? `workspace:${workspaceId}` : null, refresh);
	useRealtimeRoom(userId ? `user:${userId}` : null, refresh);
}
