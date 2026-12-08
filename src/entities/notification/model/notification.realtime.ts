"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { notificationKeys } from "./notification.keys";

const NOTIFICATION_REFRESH_EVENTS = new Set<string>([
	"notification.created",
	"notification.read",
	"notification.changed",
	REALTIME_RESYNC,
]);

export function useNotificationRealtime(userId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (NOTIFICATION_REFRESH_EVENTS.has(event.type)) {
			void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
		}
	});
}
