import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pageApi } from "@/entities/page/api/page.api";
import {
	pageKeys,
	useRecordPageVisit,
} from "@/entities/page/model/page.queries";

describe("useRecordPageVisit", () => {
	let client: QueryClient;
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);

	beforeEach(() => {
		client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		vi.restoreAllMocks();
	});

	it("records one visit per opened page and refreshes the recent list", async () => {
		const recordVisit = vi
			.spyOn(pageApi, "recordVisit")
			.mockResolvedValue(undefined);
		const invalidate = vi.spyOn(client, "invalidateQueries");

		const { rerender } = renderHook(
			({ pageId }) => useRecordPageVisit(pageId, "ws-1"),
			{ wrapper, initialProps: { pageId: "page-1" } },
		);
		rerender({ pageId: "page-1" });

		await waitFor(() =>
			expect(invalidate).toHaveBeenCalledWith({
				queryKey: pageKeys.recentVisits("ws-1"),
			}),
		);
		expect(recordVisit).toHaveBeenCalledTimes(1);
		expect(recordVisit).toHaveBeenCalledWith("page-1");

		rerender({ pageId: "page-2" });
		await waitFor(() => expect(recordVisit).toHaveBeenCalledTimes(2));
		expect(recordVisit).toHaveBeenLastCalledWith("page-2");
	});

	it("waits until the page has loaded", () => {
		const recordVisit = vi
			.spyOn(pageApi, "recordVisit")
			.mockResolvedValue(undefined);

		renderHook(() => useRecordPageVisit(undefined, undefined), { wrapper });

		expect(recordVisit).not.toHaveBeenCalled();
	});

	it("ignores a failed request so opening the page is not affected", async () => {
		const recordVisit = vi
			.spyOn(pageApi, "recordVisit")
			.mockRejectedValue(new Error("network"));
		const invalidate = vi.spyOn(client, "invalidateQueries");

		renderHook(() => useRecordPageVisit("page-1", "ws-1"), { wrapper });

		await waitFor(() => expect(recordVisit).toHaveBeenCalledTimes(1));
		expect(invalidate).not.toHaveBeenCalled();
	});
});
