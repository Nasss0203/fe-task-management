"use client";

import { useQueryClient } from "@tanstack/react-query";

import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { billingKeys } from "./billing.queries";

export const WORKSPACE_BILLING_CHANGED = "workspace.billing-changed";

const BILLING_REFRESH_EVENTS = new Set<string>([
	WORKSPACE_BILLING_CHANGED,
	REALTIME_RESYNC,
]);

export function useBillingRealtime(workspaceId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(workspaceId ? `workspace:${workspaceId}` : null, (event) => {
		if (BILLING_REFRESH_EVENTS.has(event.type)) {
			void queryClient.invalidateQueries({ queryKey: billingKeys.all });
			void queryClient.invalidateQueries({
				queryKey: workspaceKeys.all,
				exact: true,
			});
		}
	});
}
