"use client";

import { useState } from "react";

import { useRealtimeRoom } from "@/shared/realtime";

export type PageViewer = { id: string; username: string };

function isPageViewer(value: unknown): value is PageViewer {
	if (!value || typeof value !== "object") return false;
	const viewer = value as Partial<PageViewer>;
	return typeof viewer.id === "string" && typeof viewer.username === "string";
}

export function usePageViewers(pageId?: string, currentUserId?: string) {
	const [presence, setPresence] = useState<{ pageId?: string; viewers: PageViewer[] }>({
		pageId,
		viewers: [],
	});

	if (presence.pageId !== pageId) {
		setPresence({ pageId, viewers: [] });
	}

	useRealtimeRoom(pageId ? "presence:" + pageId : null, (event) => {
		if (!pageId || event.room !== "presence:" + pageId || event.type !== "page.viewers") return;
		const viewers = event.payload.viewers;
		if (Array.isArray(viewers)) {
			setPresence({ pageId, viewers: viewers.filter(isPageViewer) });
		}
	});

	return presence.pageId === pageId && currentUserId
		? presence.viewers.filter((viewer) => viewer.id !== currentUserId)
		: [];
}
