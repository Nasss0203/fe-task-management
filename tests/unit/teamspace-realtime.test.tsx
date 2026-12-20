import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RealtimeEvent } from "@/shared/realtime";
import { pageKeys } from "@/entities/page/model/page.queries";
import { teamspaceKeys } from "@/entities/teamspace/model/teamspace.queries";
import { useTeamspaceRealtime } from "@/entities/teamspace/model/teamspace.realtime";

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

function render(hook: () => void) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(hook, { wrapper });
	return invalidate;
}

function send(room: string, type: string, payload: Record<string, unknown> = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}

function invalidatedKeys(invalidate: ReturnType<typeof render>) {
	return invalidate.mock.calls.map(([filters]) => filters?.queryKey);
}

describe("useTeamspaceRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each(["workspace:ws-1", "user:user-1"])(
		"refreshes teamspaces and the page tree on teamspace.changed in %s",
		(room) => {
			const invalidate = render(() => useTeamspaceRealtime("ws-1", "user-1"));

			send(room, "teamspace.changed", { teamspaceId: "ts-1" });

			expect(invalidatedKeys(invalidate)).toEqual([
				teamspaceKeys.all,
				pageKeys.byWorkspace("ws-1"),
			]);
		},
	);

	it("does not refresh before a workspace is chosen", () => {
		const invalidate = render(() => useTeamspaceRealtime(undefined, "user-1"));

		send("user:user-1", "teamspace.changed", { teamspaceId: "ts-1" });

		expect(invalidate).not.toHaveBeenCalled();
	});
});
