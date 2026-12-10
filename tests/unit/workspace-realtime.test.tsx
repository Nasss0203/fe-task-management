import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RealtimeEvent } from "@/shared/realtime";
import { workspaceInviteKeys } from "@/entities/workspace-invite/model/workspace-invite.queries";
import { workspaceMemberKeys } from "@/entities/workspace-member/model/workspace-member.queries";
import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import { useWorkspaceRealtime } from "@/entities/workspace/model/workspace.realtime";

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

describe("useWorkspaceRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each(["workspace:ws-1", "user:user-1"])(
		"refreshes workspace, members and invites on workspace.changed in %s",
		(room) => {
			const invalidate = render(() => useWorkspaceRealtime("ws-1", "user-1"));

			send(room, "workspace.changed", { workspaceId: "ws-1" });

			expect(invalidatedKeys(invalidate)).toEqual([
				workspaceKeys.all,
				workspaceMemberKeys.all,
				workspaceInviteKeys.all,
			]);
		},
	);

	it("ignores other events", () => {
		const invalidate = render(() => useWorkspaceRealtime("ws-1", "user-1"));

		send("workspace:ws-1", "page.tree-changed");

		expect(invalidate).not.toHaveBeenCalled();
	});
});
