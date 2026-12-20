"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { workspaceExportKeys } from "./workspace-export.queries";

export const WORKSPACE_EXPORT_CHANGED = "workspace-export.changed";

export function useWorkspaceExportRealtime(userId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (event.type === REALTIME_RESYNC) {
			void queryClient.invalidateQueries({ queryKey: workspaceExportKeys.all });
			return;
		}

		const { workspaceId } = event.payload;
		if (event.type === WORKSPACE_EXPORT_CHANGED && typeof workspaceId === "string") {
			void queryClient.invalidateQueries({
				queryKey: workspaceExportKeys.list(workspaceId),
			});
		}
	});
}
