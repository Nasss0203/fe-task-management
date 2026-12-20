import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pageApi } from "@/entities/page/api/page.api";
import { usePage } from "@/entities/page/model/page.queries";

function forbidden() {
	const headers = new AxiosHeaders();
	return new AxiosError("Forbidden", "ERR_BAD_REQUEST", { headers }, null, {
		status: 403,
		statusText: "Forbidden",
		headers,
		config: { headers },
		data: {},
	});
}

afterEach(() => vi.restoreAllMocks());

describe("usePage", () => {
	it("shows lost access at once instead of retrying a 403", async () => {
		const getById = vi.spyOn(pageApi, "getById").mockRejectedValue(forbidden());
		const client = new QueryClient();
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		);

		const { result } = renderHook(() => usePage("page-1"), { wrapper });

		await waitFor(() => expect(result.current.isError).toBe(true), {
			timeout: 500,
		});
		expect(getById).toHaveBeenCalledTimes(1);
	});
});
