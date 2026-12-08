"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { databaseKeys } from "./database.queries";

export function useDatabaseRealtime(database?: { id: string; pageId: string }) {
	const queryClient = useQueryClient();

	useRealtimeRoom(database ? `page:${database.pageId}` : null, (event) => {
		if (!database) return;

		const { id } = database;
		if (event.type === REALTIME_RESYNC) {
			void queryClient.invalidateQueries({ queryKey: ["databases", id] });
			void queryClient.invalidateQueries({ queryKey: databaseKeys.detail(id) });
			return;
		}

		if (event.type !== "database.changed" || event.payload.databaseId !== id) {
			return;
		}

		switch (event.payload.scope) {
			case "rows":
				void queryClient.invalidateQueries({ queryKey: databaseKeys.rows(id) });
				break;
			case "schema":
				for (const queryKey of [
					databaseKeys.detail(id),
					databaseKeys.rows(id),
					databaseKeys.views(id),
				]) {
					void queryClient.invalidateQueries({ queryKey });
				}
				break;
			case "views":
				void queryClient.invalidateQueries({ queryKey: databaseKeys.views(id) });
				break;
		}
	});
}
