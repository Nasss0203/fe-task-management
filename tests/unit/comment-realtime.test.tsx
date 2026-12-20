import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { commentKeys } from "@/entities/comment/model/comment.queries";
import { useCommentsRealtime } from "@/entities/comment/model/comment.realtime";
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

function renderWithClient(pageId?: string) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(() => useCommentsRealtime(pageId), { wrapper });
	return invalidate;
}

function send(room: string, type: string, payload: RealtimeEvent["payload"] = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}


describe("useCommentsRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it("refreshes the target and page block counts", () => {
		const invalidate = renderWithClient("page-1");
		send("page:page-1", "comment.changed", { targetType: "PAGE_BLOCK", targetId: "block-1" });
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
			commentKeys.target({ type: "PAGE_BLOCK", id: "block-1" }),
			commentKeys.blockCounts("page-1"),
		]);
	});

	it("refreshes all comments on reconnect", () => {
		const invalidate = renderWithClient("page-1");
		send("page:page-1", "realtime.resync");
		expect(invalidate).toHaveBeenCalledWith({ queryKey: commentKeys.all });
	});

	it("ignores unrelated or malformed events", () => {
		const invalidate = renderWithClient("page-1");
		send("page:page-1", "page.tree-changed");
		send("page:page-1", "comment.changed", { targetType: "unknown", targetId: "block-1" });
		expect(invalidate).not.toHaveBeenCalled();
	});

	it("does not subscribe without a page", () => {
		renderWithClient(undefined);
		expect(roomListeners.size).toBe(0);
	});
});
