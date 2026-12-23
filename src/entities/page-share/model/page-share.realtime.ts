"use client";

import { useQueryClient } from "@tanstack/react-query";

import { pageAccessRequestKeys } from "@/entities/page-access-request/model/page-access-request.queries";
import { pageEditRequestKeys } from "@/entities/page-edit-request/model/page-edit-request.queries";
import { pageKeys } from "@/entities/page/model/page.queries";
import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { pageShareKeys } from "./page-share.queries";

export const PAGE_ACCESS_CHANGED = "page.access-changed";

function usePageAccessRefresh() {
	const queryClient = useQueryClient();

	return (pageId?: string, refetchType?: "none") => {
		for (const queryKey of [
			pageShareKeys.all,
			pageAccessRequestKeys.all,
			pageEditRequestKeys.all,
			pageId ? pageKeys.detail(pageId) : ["pages", "detail"],
		]) {
			void queryClient.invalidateQueries({ queryKey, refetchType });
		}
	};
}

export function usePageAccessRealtime(pageId?: string) {
	const refresh = usePageAccessRefresh();

	useRealtimeRoom(pageId ? `page:${pageId}` : null, (event) => {
		if (event.type === PAGE_ACCESS_CHANGED || event.type === REALTIME_RESYNC) {
			refresh(pageId);
		}
	}, () => refresh(pageId, "none"));
}

export function usePageShareInboxRealtime(userId?: string) {
	const refresh = usePageAccessRefresh();

	useRealtimeRoom(userId ? `user:${userId}` : null, (event) => {
		if (event.type !== PAGE_ACCESS_CHANGED) return;

		const { pageId } = event.payload;
		refresh(typeof pageId === "string" ? pageId : undefined);
	}, () => refresh(undefined, "none"));
}
