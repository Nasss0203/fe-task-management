import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useIncrementalRows } from "@/widgets/database-view/model/use-incremental-rows";

const items = (count: number) => Array.from({ length: count }, (_, index) => index);

describe("useIncrementalRows", () => {
	it("shows 50 items, then 50 more each time until all are shown", () => {
		const { result } = renderHook(() => useIncrementalRows(items(120), "view-1"));
		expect(result.current.visibleItems).toHaveLength(50);
		expect(result.current.hasMore).toBe(true);

		act(() => result.current.showMore());
		expect(result.current.visibleItems).toHaveLength(100);

		act(() => result.current.showMore());
		expect(result.current.visibleItems).toHaveLength(120);
		expect(result.current.hasMore).toBe(false);
	});

	it.each([30, 50])("has nothing more to show with %i items", (count) => {
		const { result } = renderHook(() => useIncrementalRows(items(count), "view-1"));
		expect(result.current.visibleItems).toHaveLength(count);
		expect(result.current.hasMore).toBe(false);
	});

	it("keeps a pinned item past the limit visible and continues after it", () => {
		const { result } = renderHook(() => useIncrementalRows(items(150), "view-1", 99));
		expect(result.current.visibleItems).toHaveLength(100);

		act(() => result.current.showMore());
		expect(result.current.visibleItems).toHaveLength(150);
	});

	it("keeps the count when the items change and resets it for another view", () => {
		const { result, rerender } = renderHook(
			({ count, viewId }) => useIncrementalRows(items(count), viewId),
			{ initialProps: { count: 120, viewId: "view-1" } },
		);
		act(() => result.current.showMore());

		rerender({ count: 110, viewId: "view-1" });
		expect(result.current.visibleItems).toHaveLength(100);

		rerender({ count: 110, viewId: "view-2" });
		expect(result.current.visibleItems).toHaveLength(50);
	});
});
