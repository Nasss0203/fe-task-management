import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { toast } from "sonner";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { notificationKeys } from "@/entities/notification/model/notification.keys";
import { useNotificationRealtime } from "@/entities/notification/model/notification.realtime";
import type { RealtimeEvent } from "@/shared/realtime";

const roomListeners = vi.hoisted(
	() => new Map<string, (event: RealtimeEvent) => void>(),
);

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));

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

function send(room: string, type: string, payload: Record<string, unknown> = {}) {
	roomListeners.get(room)?.({ room, type, payload });
}

describe("useNotificationRealtime", () => {
	beforeEach(() => {
		roomListeners.clear();
		vi.clearAllMocks();
	});

	it("toasts a page shared with you and opens it from the toast", () => {
		renderWithClient("user-1");

		send("user:user-1", "notification.created", {
			type: "page.share.added",
			title: "A page was shared with you",
			message: "You can now open Roadmap.",
			actionUrl: "/page/page-1",
		});

		expect(toast.success).toHaveBeenCalledTimes(1);
		const [title, options] = vi.mocked(toast.success).mock.calls[0];
		expect(title).toBe("A page was shared with you");
		expect(options?.description).toBe("You can now open Roadmap.");
		const action = options?.action as { label: string; onClick: () => void };
		expect(action.label).toBe("open");
		action.onClick();
		expect(push).toHaveBeenCalledWith("/page/page-1");
	});

	it("warns when your page access was removed, without a link", () => {
		renderWithClient("user-1");

		send("user:user-1", "notification.created", {
			type: "page.share.removed",
			title: "Your page access was removed",
			actionUrl: null,
		});

		expect(toast.warning).toHaveBeenCalledWith("Your page access was removed", {
			description: undefined,
			action: undefined,
		});
	});

	it("does not toast other notification types", () => {
		renderWithClient("user-1");

		send("user:user-1", "notification.created", {
			type: "comment.replied",
			title: "New reply",
		});

		expect(toast.success).not.toHaveBeenCalled();
		expect(toast.warning).not.toHaveBeenCalled();
	});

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
