"use client";

import { useState } from "react";

export const ROW_RENDER_STEP = 50;

export function useIncrementalRows<T>(
	items: readonly T[],
	resetKey: string,
	pinnedIndex = -1,
) {
	const [state, setState] = useState({ resetKey, limit: ROW_RENDER_STEP });
	const limit = state.resetKey === resetKey ? state.limit : ROW_RENDER_STEP;
	const visibleCount = Math.max(limit, pinnedIndex + 1);

	return {
		visibleItems: items.slice(0, visibleCount),
		hasMore: items.length > visibleCount,
		showMore: () =>
			setState({ resetKey, limit: visibleCount + ROW_RENDER_STEP }),
	};
}
