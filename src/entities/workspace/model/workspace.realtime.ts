"use client";

import { useQueryClient } from "@tanstack/react-query";

import { workspaceInviteKeys } from "@/entities/workspace-invite/model/workspace-invite.queries";
import { workspaceMemberKeys } from "@/entities/workspace-member/model/workspace-member.queries";
import {
	REALTIME_RESYNC,
	type RealtimeEvent,
	useRealtimeRoom,
} from "@/shared/realtime";

import { workspaceKeys } from "./workspace.queries";

export const WORKSPACE_CHANGED = "workspace.changed";

const WORKSPACE_REFRESH_EVENTS = new Set<string>([
	WORKSPACE_CHANGED,
	REALTIME_RESYNC,
]);

export function useWorkspaceRealtime(workspaceId?: string, userId?: string) {
	const queryClient = useQueryClient();

	const refresh = (event: RealtimeEvent) => {
		if (!WORKSPACE_REFRESH_EVENTS.has(event.type)) return;

		for (const queryKey of [
			workspaceKeys.all,
			workspaceMemberKeys.all,
			workspaceInviteKeys.all,
		]) {
			void queryClient.invalidateQueries({ queryKey });
		}
	};

	useRealtimeRoom(workspaceId ? `workspace:${workspaceId}` : null, refresh);
	useRealtimeRoom(userId ? `user:${userId}` : null, refresh);
}
