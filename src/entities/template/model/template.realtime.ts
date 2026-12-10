"use client";

import { useQueryClient } from "@tanstack/react-query";

import { creatorKeys } from "@/entities/creator/model/creator.queries";
import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { templateKeys } from "./template.queries";

export const TEMPLATE_PURCHASED = "template.purchased";

export function useTemplatePurchaseRealtime(userId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (event.type !== TEMPLATE_PURCHASED && event.type !== REALTIME_RESYNC) {
			return;
		}

		void queryClient.invalidateQueries({ queryKey: templateKeys.all });
		void queryClient.invalidateQueries({ queryKey: creatorKeys.all });
	});
}
