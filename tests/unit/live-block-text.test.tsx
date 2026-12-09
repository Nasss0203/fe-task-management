import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	AUTOSAVE_IDLE_MS,
	DRAFT_AUTHOR_VISIBLE_MS,
	DRAFT_SEND_INTERVAL_MS,
	isLiveBlockField,
	useLiveBlockText,
} from "@/entities/page-block/model/use-live-block-text";
import type { RealtimeEvent } from "@/shared/realtime";

const roomListeners = vi.hoisted(
	() => new Map<string, (event: RealtimeEvent) => void>(),
);
const sendBlockDraft = vi.hoisted(() => vi.fn());

vi.mock("@/shared/realtime", () => ({
	sendBlockDraft,
	useRealtimeRoom: (room: string | null, onEvent: (event: RealtimeEvent) => void) => {
		if (room) roomListeners.set(room, onEvent);
	},
}));

const room = "page:page-1";
const block = { id: "block-1", page_id: "page-1", row_id: null };

function setup(initial = "Alpha") {
	const element = document.createElement("textarea");
	document.body.append(element);
	const apply = vi.fn();
	const save = vi.fn();
	const elementRef = { current: element };
	const view = renderHook(
		({ stored, serverStored }: { stored: string; serverStored: string }) =>
			useLiveBlockText({
				block,
				enabled: true,
				stored,
				serverStored,
				elementRef,
				apply,
				save,
			}),
		{ initialProps: { stored: initial, serverStored: initial } },
	);
	return { element, apply, save, ...view };
}

function draft(payload: Record<string, unknown>) {
	act(() =>
		roomListeners.get(room)?.({
			room,
			type: "page.block-draft",
			payload: {
				blockId: "block-1",
				rowId: null,
				user: { id: "user-b", username: "Bob" },
				...payload,
			},
		}),
	);
}

describe("useLiveBlockText", () => {
	beforeEach(() => {
		roomListeners.clear();
		sendBlockDraft.mockReset();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		document.body.innerHTML = "";
	});

	it("sends throttled drafts of the latest text only while the field is focused", () => {
		const { element, rerender } = setup();

		rerender({ stored: "Alpha b", serverStored: "Alpha" });
		act(() => vi.advanceTimersByTime(AUTOSAVE_IDLE_MS));
		expect(sendBlockDraft).not.toHaveBeenCalled();

		element.focus();
		rerender({ stored: "Alpha t", serverStored: "Alpha" });
		rerender({ stored: "Alpha ty", serverStored: "Alpha" });
		act(() => vi.advanceTimersByTime(0));
		expect(sendBlockDraft).toHaveBeenCalledTimes(1);
		expect(sendBlockDraft).toHaveBeenLastCalledWith({
			pageId: "page-1",
			blockId: "block-1",
			rowId: null,
			text: "Alpha ty",
		});

		rerender({ stored: "Alpha typ", serverStored: "Alpha" });
		rerender({ stored: "Alpha typi", serverStored: "Alpha" });
		act(() => vi.advanceTimersByTime(DRAFT_SEND_INTERVAL_MS - 1));
		expect(sendBlockDraft).toHaveBeenCalledTimes(1);
		act(() => vi.advanceTimersByTime(1));
		expect(sendBlockDraft).toHaveBeenCalledTimes(2);
		expect(sendBlockDraft).toHaveBeenLastCalledWith(
			expect.objectContaining({ text: "Alpha typi" }),
		);
	});

	it("shows a remote draft and its author, but never over the field being edited", () => {
		const { element, apply, result } = setup();

		draft({ text: "Alpha from Bob" });
		expect(apply).toHaveBeenLastCalledWith("Alpha from Bob");
		expect(result.current.author).toBe("Bob");

		element.focus();
		draft({ text: "Alpha again" });
		expect(apply).toHaveBeenCalledTimes(1);
		expect(result.current.author).toBe("Bob");

		act(() => vi.advanceTimersByTime(DRAFT_AUTHOR_VISIBLE_MS));
		expect(result.current.author).toBeNull();
	});

	it("ignores drafts of other blocks or other task content", () => {
		const { apply, result } = setup();

		draft({ blockId: "block-2", text: "Other" });
		draft({ rowId: "row-1", text: "Row" });
		draft({ text: 42 });

		expect(apply).not.toHaveBeenCalled();
		expect(result.current.author).toBeNull();
	});

	it("saves once after the user stops typing and not again without changes", () => {
		const { element, save, rerender, result } = setup();
		element.focus();

		rerender({ stored: "Alpha typing", serverStored: "Alpha" });
		act(() => vi.advanceTimersByTime(AUTOSAVE_IDLE_MS - 1));
		expect(save).not.toHaveBeenCalled();
		act(() => vi.advanceTimersByTime(1));
		expect(save).toHaveBeenCalledTimes(1);

		act(() => result.current.onBlur());
		expect(save).toHaveBeenCalledTimes(1);
	});

	it("holds a saved change for the focused field and applies it on blur when nothing was typed", () => {
		const { element, apply, save, rerender, result } = setup();
		element.focus();

		rerender({ stored: "Alpha", serverStored: "Alpha remote" });
		expect(apply).not.toHaveBeenCalled();

		element.blur();
		act(() => result.current.onBlur());
		expect(apply).toHaveBeenCalledWith("Alpha remote");
		expect(save).not.toHaveBeenCalled();
	});

	it("keeps unsaved typing over a saved change and saves it on blur", () => {
		const { element, apply, save, rerender, result } = setup();
		element.focus();

		rerender({ stored: "Alpha mine", serverStored: "Alpha" });
		rerender({ stored: "Alpha mine", serverStored: "Alpha remote" });
		element.blur();
		act(() => result.current.onBlur());

		expect(save).toHaveBeenCalledTimes(1);
		expect(apply).not.toHaveBeenCalled();
	});

	it("applies a saved change at once when the field is not focused", () => {
		const { apply, rerender } = setup();

		rerender({ stored: "Alpha", serverStored: "Alpha remote" });

		expect(apply).toHaveBeenCalledWith("Alpha remote");
	});

	it("marks its field as live while mounted", () => {
		const { element, unmount } = setup();

		expect(isLiveBlockField(element)).toBe(true);
		unmount();
		expect(isLiveBlockField(element)).toBe(false);
	});
});
