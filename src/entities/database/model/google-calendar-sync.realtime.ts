"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

export const CALENDAR_SYNC_CHANGED = "calendar-sync.changed";

export function useGoogleCalendarSyncRealtime(userId?: string) {
	const queryClient = useQueryClient();

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (event.type !== CALENDAR_SYNC_CHANGED && event.type !== REALTIME_RESYNC) {
			return;
		}

		void queryClient.invalidateQueries({
			predicate: ({ queryKey }) =>
				queryKey[0] === "databases" && queryKey[2] === "google-calendar-sync",
		});
	});
}
