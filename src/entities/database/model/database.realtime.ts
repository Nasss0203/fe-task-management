"use client";

import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { databaseKeys } from "./database.queries";

export function useDatabaseRealtime(database?: { id: string; pageId: string }) {
	const queryClient = useQueryClient();

	const invalidateAll = (id: string, refetchType?: "none") => {
		for (const queryKey of [["databases", id], databaseKeys.detail(id)]) {
			void queryClient.invalidateQueries({ queryKey, refetchType });
		}
	};

	useRealtimeRoom(database ? `page:${database.pageId}` : null, (event) => {
		if (!database) return;

		const { id } = database;
		if (event.type === REALTIME_RESYNC) {
			invalidateAll(id);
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
	}, () => {
		if (database) invalidateAll(database.id, "none");
	});
}
