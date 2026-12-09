import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { publicSiteKeys } from "@/entities/public-site/model/public-site.queries";
import { usePublicPageRealtime } from "@/entities/public-site/model/public-site.realtime";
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
	renderHook(() => usePublicPageRealtime("example", "/child", pageId), { wrapper });
	return invalidate;
}

function send(room: string, type: string, payload: RealtimeEvent["payload"] = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}


describe("usePublicPageRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each(["page.blocks-changed", "database.changed", "realtime.resync"])("refreshes the current public page on %s", (type) => {
		const invalidate = renderWithClient("page-1");
		send("public-page:page-1", type);
		expect(invalidate).toHaveBeenCalledWith({
			queryKey: publicSiteKeys.detail("example", "/child"),
			exact: true,
		});
	});

	it("ignores other events and does not subscribe without a page", () => {
		renderWithClient(undefined);
		expect(roomListeners.size).toBe(0);
		const invalidate = renderWithClient("page-1");
		send("public-page:page-1", "comment.changed");
		expect(invalidate).not.toHaveBeenCalled();
	});
});
