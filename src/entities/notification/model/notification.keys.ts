import type { NotificationFilters } from "./notification.types";

export const notificationKeys = {
	all: ["notifications"] as const,

	lists: () => [...notificationKeys.all, "list"] as const,

	list: (filters: NotificationFilters = {}) =>
		[...notificationKeys.lists(), filters] as const,

	unreadCounts: () => [...notificationKeys.all, "unread-count"] as const,

	unreadCount: (workspaceId?: string) =>
		[...notificationKeys.unreadCounts(), workspaceId ?? null] as const,
};
