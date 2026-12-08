import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { notificationKeys } from "@/entities/notification/model/notification.keys";
import { useNotificationRealtime } from "@/entities/notification/model/notification.realtime";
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

function renderWithClient(userId?: string) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(() => useNotificationRealtime(userId), { wrapper });
	return invalidate;
}

function send(room: string, type: string) {
	roomListeners.get(room)?.({ room, type, payload: {} });
}

describe("useNotificationRealtime", () => {
	beforeEach(() => roomListeners.clear());

	it.each([
		"notification.created",
		"notification.read",
		"notification.changed",
		"realtime.resync",
	])("refreshes notifications on %s", (type) => {
		const invalidate = renderWithClient("user-1");

		send("user:user-1", type);

		expect(invalidate).toHaveBeenCalledWith({
			queryKey: notificationKeys.all,
		});
	});

	it("ignores other events in the user room", () => {
		const invalidate = renderWithClient("user-1");

		send("user:user-1", "page.changed");

		expect(invalidate).not.toHaveBeenCalled();
	});

	it("does not listen before the user is known", () => {
		renderWithClient(undefined);

		expect(roomListeners.size).toBe(0);
	});
});
