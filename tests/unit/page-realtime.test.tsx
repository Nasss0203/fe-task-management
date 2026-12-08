import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pageKeys } from "@/entities/page/model/page.queries";
import { usePageTreeRealtime } from "@/entities/page/model/page.realtime";
import type { RealtimeEvent } from "@/shared/realtime";

const roomListeners = vi.hoisted(
	() => new Map<string, (event: RealtimeEvent) => void>(),
);

vi.mock("@/shared/realtime", () => ({
	REALTIME_RESYNC: "realtime.resync",
	useRealtimeRoom: (
		room: string | null | undefined,
		onEvent: (event: RealtimeEvent) => void,
	) => {
		if (room) roomListeners.set(room, onEvent);
	},
}));

function renderWithClient(workspaceId?: string) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(() => usePageTreeRealtime(workspaceId), { wrapper });
	return invalidate;
}

function send(room: string, type: string) {
	roomListeners.get(room)?.({ room, type, payload: {} });
}

describe("usePageTreeRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each(["page.tree-changed", "realtime.resync"])(
		"refreshes the page tree and open pages on %s",
		(type) => {
			const invalidate = renderWithClient("ws-1");

			send("workspace:ws-1", type);

			const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
			expect(keys).toEqual([
				pageKeys.byWorkspace("ws-1"),
				pageKeys.favorites("ws-1"),
				pageKeys.recentVisits("ws-1"),
				pageKeys.trash("ws-1"),
				["pages", "detail"],
			]);
		},
	);

	it("ignores other events in the workspace room", () => {
		const invalidate = renderWithClient("ws-1");

		send("workspace:ws-1", "notification.created");

		expect(invalidate).not.toHaveBeenCalled();
	});

	it("does not listen before a workspace is chosen", () => {
		renderWithClient(undefined);

		expect(roomListeners.size).toBe(0);
	});
});
