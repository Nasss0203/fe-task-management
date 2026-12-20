"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";
import { publicSiteKeys } from "./public-site.queries";

export function usePublicPageRealtime(subdomain: string, path: string, pageId?: string) {
	const client = useQueryClient();

	useRealtimeRoom(pageId ? "public-page:" + pageId : null, (event) => {
		if (
			event.type === "page.blocks-changed" ||
			event.type === "database.changed" ||
			event.type === REALTIME_RESYNC
		) {
			void client.invalidateQueries({ queryKey: publicSiteKeys.detail(subdomain, path || "/"), exact: true });
		}
	});
}
