import { ApiResponse } from "@/shared/api";
import instance from "@/shared/api/api-client";

import type {
	Notification,
	NotificationFilters,
	NotificationUnreadCount,
} from "../model/notification.types";

const NOTIFICATION_API = "/notifications";

export const notificationApi = {
	getNotifications: async (
		filters: NotificationFilters = {},
		cursorId?: string,
	): Promise<Notification[]> => {
		const response = await instance.get<ApiResponse<Notification[]>>(
			"/notifications",
			{
				params: {
					limit: 30,
					...filters,
					cursorId,
				},
			},
		);

		return response.data.data;
	},

	getUnreadCount: async (
		workspaceId?: string,
	): Promise<NotificationUnreadCount> => {
		const response = await instance.get<
			ApiResponse<NotificationUnreadCount>
		>(`${NOTIFICATION_API}/unread-count`, { params: { workspaceId } });

		return response.data.data;
	},

	markAsRead: async (
		notificationId: string,
	): Promise<{ updated: number }> => {
		const response = await instance.patch<ApiResponse<{ updated: number }>>(
			`${NOTIFICATION_API}/${notificationId}/read`,
		);

		return response.data.data;
	},

	markAllAsRead: async (workspaceId?: string): Promise<{ updated: number }> => {
		const response = await instance.patch<ApiResponse<{ updated: number }>>(
			`${NOTIFICATION_API}/read-all`,
			undefined,
			{ params: { workspaceId } },
		);

		return response.data.data;
	},
};
