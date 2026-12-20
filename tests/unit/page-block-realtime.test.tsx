import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { activityKeys } from "@/entities/activity/model/activity.keys";
import { pageBlockKeys } from "@/entities/page-block/model/page-block.queries";
import { usePageBlocksRealtime } from "@/entities/page-block/model/page-block.realtime";
import { useLiveBlockText } from "@/entities/page-block/model/use-live-block-text";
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

const room = "page:page-1";
const detailPrefix = [...pageBlockKeys.all, "detail"];
const pageActivity = activityKeys.page("page-1");

function setup(pageId?: string, rowId?: string) {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	renderHook(() => usePageBlocksRealtime(pageId, rowId), { wrapper });
	const keys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
	return { queryClient, keys };
}

function send(type: string, payload: RealtimeEvent["payload"] = {}) {
	act(() => roomListeners.get(room)?.({ room, type, payload }));
}

function focusInsideEditor() {
	const editor = document.createElement("div");
	editor.setAttribute("data-page-block-editor", "");
	const textarea = document.createElement("textarea");
	editor.append(textarea);
	document.body.append(editor);
	textarea.focus();
	return textarea;
}

describe("usePageBlocksRealtime", () => {
	beforeEach(() => {
		roomListeners.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		document.body.innerHTML = "";
	});

	it("refreshes the page blocks for a page change and after reconnecting", () => {
		const { keys } = setup("page-1");

		send("page.blocks-changed", { rowId: null });
		send("realtime.resync");

		expect(keys()).toEqual([
			pageActivity,
			pageBlockKeys.byPage("page-1"),
			detailPrefix,
			pageBlockKeys.byPage("page-1"),
			detailPrefix,
		]);
	});

	it("refreshes only the matching task content", () => {
		const { keys } = setup("page-1", "row-1");

		send("page.blocks-changed", { rowId: null });
		send("page.blocks-changed", { rowId: "row-2" });
		send("page.blocks-changed", { rowId: "row-1" });

		expect(keys()).toEqual([pageBlockKeys.byRow("row-1"), detailPrefix]);
	});

	it("ignores other events and does not listen without a page", () => {
		const { keys } = setup("page-1");
		send("database.changed", { databaseId: "database-1", scope: "rows" });
		expect(keys()).toEqual([]);

		roomListeners.clear();
		setup(undefined);
		expect(roomListeners.size).toBe(0);
	});

	it("waits while the user is typing in a block and refreshes once focus leaves", () => {
		const { keys } = setup("page-1");
		const textarea = focusInsideEditor();

		send("page.blocks-changed", { rowId: null });
		send("page.blocks-changed", { rowId: null });
		act(() => vi.runAllTimers());
		expect(keys()).toEqual([pageActivity, pageActivity]);

		act(() => {
			textarea.blur();
			vi.runAllTimers();
		});
		expect(keys()).toEqual([
			pageActivity,
			pageActivity,
			pageBlockKeys.byPage("page-1"),
			detailPrefix,
		]);
	});

	it("refreshes at once when the focused field keeps its own typing", () => {
		const { keys } = setup("page-1");
		const textarea = focusInsideEditor();
		renderHook(() =>
			useLiveBlockText({
				block: { id: "block-1", page_id: "page-1" },
				enabled: false,
				stored: "Alpha",
				serverStored: "Alpha",
				elementRef: { current: textarea },
				apply: vi.fn(),
				save: vi.fn(),
			}),
		);

		send("page.blocks-changed", { rowId: null });

		expect(textarea).toHaveFocus();
		expect(keys()).toEqual([
			pageActivity,
			pageBlockKeys.byPage("page-1"),
			detailPrefix,
		]);
	});

	it("waits for a running save before refreshing", () => {
		const { queryClient, keys } = setup("page-1");
		const isMutating = vi.spyOn(queryClient, "isMutating").mockReturnValue(1);

		send("page.blocks-changed", { rowId: null });
		expect(keys()).toEqual([pageActivity]);

		isMutating.mockReturnValue(0);
		act(() => vi.advanceTimersByTime(300));
		expect(keys()).toEqual([
			pageActivity,
			pageBlockKeys.byPage("page-1"),
			detailPrefix,
		]);
	});
});
