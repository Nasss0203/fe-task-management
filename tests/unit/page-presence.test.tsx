import { act, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePageViewers } from "@/entities/page/model/page-presence";
import type { RealtimeEvent } from "@/shared/realtime";
import { PageViewerAvatars } from "@/widgets/dashboard-header/ui/page-viewer-avatars";

const subscribe = vi.hoisted(() => vi.fn<(room: string | null, callback: (event: RealtimeEvent) => void) => void>());
vi.mock("@/shared/realtime", () => ({ useRealtimeRoom: subscribe }));

const alice = { id: "a", username: "Alice" };
const bob = { id: "b", username: "Bob" };

describe("page presence", () => {
	beforeEach(() => subscribe.mockClear());

	it("updates the page list and hides the current user", () => {
		const { result, rerender } = renderHook(({ pageId, userId }) => usePageViewers(pageId, userId), {
			initialProps: { pageId: "one", userId: "a" },
		});
		const [room, handle] = subscribe.mock.lastCall!;
		expect(room).toBe("presence:one");

		act(() => handle({ room: "presence:one", type: "page.viewers", payload: { viewers: [alice, bob] } }));
		expect(result.current).toEqual([bob]);
		act(() => handle({ room: "presence:one", type: "comment.changed", payload: {} }));
		expect(result.current).toEqual([bob]);

		rerender({ pageId: "two", userId: "a" });
		expect(result.current).toEqual([]);
		rerender({ pageId: "one", userId: "a" });
		expect(result.current).toEqual([]);
	});

	it("does not subscribe until there is a page", () => {
		renderHook(() => usePageViewers(undefined, alice.id));
		expect(subscribe).toHaveBeenCalledWith(null, expect.any(Function));
	});

	it("shows three initials and a count with the remaining names", () => {
		const { container, rerender } = render(<PageViewerAvatars viewers={[]} />);
		expect(container).toBeEmptyDOMElement();

		rerender(<PageViewerAvatars viewers={[
			alice, bob, { id: "c", username: "Cam" },
			{ id: "d", username: "Dana" }, { id: "e", username: "Em" },
		]} />);
		expect(screen.getByRole("img", { name: "Alice" })).toHaveTextContent("A");
		expect(screen.getByRole("img", { name: "Bob" })).toHaveTextContent("B");
		expect(screen.getByRole("img", { name: "Cam" })).toHaveTextContent("C");
		expect(screen.getByRole("img", { name: "Dana, Em" })).toHaveTextContent("+2");
		expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3);
	});
});
