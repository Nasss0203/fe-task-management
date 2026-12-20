"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { getNotificationHref } from "../lib/notification-navigation";
import { notificationKeys } from "./notification.keys";

const NOTIFICATION_REFRESH_EVENTS = new Set<string>([
	"notification.created",
	"notification.read",
	"notification.changed",
	REALTIME_RESYNC,
]);

const TOASTED_TYPES = new Set<string>(["page.share.added", "page.share.removed"]);

const text = (value: unknown) => (typeof value === "string" ? value : null);

export function useNotificationRealtime(userId?: string) {
	const queryClient = useQueryClient();
	const router = useRouter();
	const t = useTranslations("notifications");

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (!NOTIFICATION_REFRESH_EVENTS.has(event.type)) return;

		void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

		const { payload } = event;
		const type = text(payload.type);
		const title = text(payload.title);
		if (event.type !== "notification.created" || !type || !title) return;
		if (!TOASTED_TYPES.has(type)) return;

		const href = getNotificationHref(text(payload.actionUrl));
		const show = type === "page.share.removed" ? toast.warning : toast.success;

		show(title, {
			description: text(payload.message) ?? undefined,
			action: href
				? { label: t("open"), onClick: () => router.push(href) }
				: undefined,
		});
	});
}
