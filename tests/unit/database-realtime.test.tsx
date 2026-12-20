import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { databaseKeys } from "@/entities/database/model/database.queries";
import { useDatabaseRealtime } from "@/entities/database/model/database.realtime";
import type { RealtimeEvent } from "@/shared/realtime";

const roomListeners = vi.hoisted(
	() => new Map<string, (event: RealtimeEvent) => void>(),
);

vi.mock("@/shared/realtime", () => ({
	REALTIME_RESYNC: "realtime.resync",
	useRealtimeRoom: (room: string | null, onEvent: (event: RealtimeEvent) => void) => {
		if (room) roomListeners.set(room, onEvent);
	},
}));

const database = { id: "database-1", pageId: "page-1" };
const room = "page:page-1";

function setup(target?: typeof database) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(() => useDatabaseRealtime(target), { wrapper });
	return invalidate;
}

function send(type: string, payload: RealtimeEvent["payload"] = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}

describe("useDatabaseRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each([
		["rows", [databaseKeys.rows(database.id)]],
		["schema", [databaseKeys.detail(database.id), databaseKeys.rows(database.id), databaseKeys.views(database.id)]],
		["views", [databaseKeys.views(database.id)]],
	])("refreshes the relevant cache keys for scope %s", (scope, expected) => {
		const invalidate = setup(database);
		send("database.changed", { databaseId: database.id, scope });
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual(expected);
	});

	it("refreshes detail and the database query prefix after reconnecting", () => {
		const invalidate = setup(database);
		send("realtime.resync");
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
			["databases", database.id],
			databaseKeys.detail(database.id),
		]);
	});

	it("ignores another database, event type and unknown scope", () => {
		const invalidate = setup(database);
		send("database.changed", { databaseId: "other", scope: "rows" });
		send("page.tree-changed", { databaseId: database.id, scope: "rows" });
		send("database.changed", { databaseId: database.id, scope: "other" });
		expect(invalidate).not.toHaveBeenCalled();
	});

	it("subscribes only after reading the database's owning page", () => {
		setup();
		expect(roomListeners.size).toBe(0);
	});
});
