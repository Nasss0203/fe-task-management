import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RealtimeEvent } from "@/shared/realtime";
import { pageAccessRequestKeys } from "@/entities/page-access-request/model/page-access-request.queries";
import { pageEditRequestKeys } from "@/entities/page-edit-request/model/page-edit-request.queries";
import { pageShareKeys } from "@/entities/page-share/model/page-share.queries";
import {
	usePageAccessRealtime,
	usePageShareInboxRealtime,
} from "@/entities/page-share/model/page-share.realtime";
import { pageKeys } from "@/entities/page/model/page.queries";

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

const accessKeys = (pageId: string) => [
	pageShareKeys.all,
	pageAccessRequestKeys.all,
	pageEditRequestKeys.all,
	pageKeys.detail(pageId),
];

describe("page access realtime", () => {
	beforeEach(() => roomListeners.clear());

	it("refreshes shares, requests and the page when its access changes", () => {
		const invalidate = render(() => usePageAccessRealtime("page-1"));

		send("page:page-1", "page.access-changed", { pageId: "page-1" });

		expect(invalidatedKeys(invalidate)).toEqual(accessKeys("page-1"));
	});

	it("refreshes the page named in the user room after a share is removed", () => {
		const invalidate = render(() => usePageShareInboxRealtime("user-1"));

		send("user:user-1", "page.access-changed", { pageId: "page-2" });

		expect(invalidatedKeys(invalidate)).toEqual(accessKeys("page-2"));
	});

	it("ignores block changes in the page room", () => {
		const invalidate = render(() => usePageAccessRealtime("page-1"));

		send("page:page-1", "page.blocks-changed", { pageId: "page-1" });

		expect(invalidate).not.toHaveBeenCalled();
	});
});
