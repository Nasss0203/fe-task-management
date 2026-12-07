import { useMutation, useQueryClient } from "@tanstack/react-query";

import { notificationApi } from "../api/notification.api";
import { notificationKeys } from "./notification.keys";

export function useMarkNotificationRead() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (notificationId: string) =>
			notificationApi.markAsRead(notificationId),

		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: notificationKeys.list(),
			});

			queryClient.invalidateQueries({
				queryKey: notificationKeys.unreadCounts(),
			});
		},
	});
}

export function useMarkAllNotificationsRead(workspaceId?: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => notificationApi.markAllAsRead(workspaceId),

		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: notificationKeys.list(),
			});

			queryClient.invalidateQueries({
				queryKey: notificationKeys.unreadCounts(),
			});
		},
	});
}
