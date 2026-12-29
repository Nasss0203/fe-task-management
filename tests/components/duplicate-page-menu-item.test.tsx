import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Page } from "@/entities/page/model/page.types";
import { DuplicatePageMenuItem } from "@/features/page/duplicate-page/ui/duplicate-page-menu-item";
import instance from "@/shared/api/api-client";
import { DropdownMenu, DropdownMenuContent } from "@/shared/ui/dropdown-menu";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const page = { id: "page-1", title: "Plan", workspace_id: "ws" } as Page;

async function duplicate() {
	const onDuplicated = vi.fn();
	render(
		<QueryClientProvider client={new QueryClient()}>
			<DropdownMenu open>
				<DropdownMenuContent>
					<DuplicatePageMenuItem page={page} onDuplicated={onDuplicated} />
				</DropdownMenuContent>
			</DropdownMenu>
		</QueryClientProvider>,
	);
	await userEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
	return onDuplicated;
}

describe("DuplicatePageMenuItem", () => {
	beforeEach(() => vi.clearAllMocks());
	afterEach(() => vi.restoreAllMocks());

	it("opens the copy returned by the backend", async () => {
		const post = vi.spyOn(instance, "post").mockResolvedValue({
			data: { statusCode: 201, message: "OK", data: { id: "page-copy" } },
		});

		const onDuplicated = await duplicate();

		await waitFor(() => expect(push).toHaveBeenCalledWith("/page/page-copy"));
		expect(post).toHaveBeenCalledWith("/page/page-1/duplicate", undefined, {
			params: { workspaceId: "ws" },
		});
		expect(onDuplicated).toHaveBeenCalledOnce();
	});

	it("stays on the page and shows an error when duplicating fails", async () => {
		vi.spyOn(instance, "post").mockRejectedValue(new Error("offline"));

		const onDuplicated = await duplicate();

		await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
		expect(push).not.toHaveBeenCalled();
		expect(onDuplicated).not.toHaveBeenCalled();
	});
});
