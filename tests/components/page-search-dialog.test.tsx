import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const searchHook = vi.fn();

globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
} as unknown as typeof ResizeObserver;

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

vi.mock("@/entities/page/model/page.queries", () => ({
	usePageSearch: (...args: unknown[]) => searchHook(...args),
}));

vi.mock("@/entities/workspace-member/model/workspace-member.queries", () => ({
	useWorkspacePeople: () => ({
		data: [{ user_id: "user-a", full_name: "An Nguyen", email: "an@example.com" }],
	}),
}));

vi.mock("@/entities/teamspace/model/teamspace.queries", () => ({
	useTeamspaces: () => ({ data: [{ id: "ts-1", name: "Marketing" }] }),
}));

import { PageSearchDialog, usePageSearchDialog } from "@/features/page-search";

describe("PageSearchDialog", () => {
	beforeEach(() => {
		push.mockReset();
		searchHook.mockReset();
		usePageSearchDialog.setState({ open: false });
		searchHook.mockReturnValue({
			data: [
				{
					pageId: "page-1",
					title: "Kế hoạch sprint",
					icon: "🚀",
					teamspaceId: null,
					parentPageId: null,
					updatedAt: "2026-10-25T00:00:00.000Z",
					matchedIn: "content",
					snippet: "…Lên kế hoạch sprint…",
				},
			],
			isFetching: false,
			isError: false,
		});
	});

	it("opens with Ctrl+K, searches the workspace and opens the chosen page", () => {
		render(<PageSearchDialog workspaceId='ws-1' />);

		expect(screen.queryByPlaceholderText("Search pages and content…")).toBeNull();

		fireEvent.keyDown(window, { key: "k", ctrlKey: true });

		expect(screen.getByPlaceholderText("Search pages and content…")).toBeInTheDocument();
		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", true, {});
		expect(screen.getByText("Recently edited")).toBeInTheDocument();
		expect(screen.getByText("…Lên kế hoạch sprint…")).toBeInTheDocument();

		fireEvent.click(screen.getByText("Kế hoạch sprint"));

		expect(push).toHaveBeenCalledWith("/page/page-1");
		expect(usePageSearchDialog.getState().open).toBe(false);
	});

	it("does not query while closed", () => {
		render(<PageSearchDialog workspaceId='ws-1' />);

		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", false, {});
	});

	it("sends each chosen filter, clears them and resets when closed", async () => {
		const user = userEvent.setup();
		render(<PageSearchDialog workspaceId='ws-1' />);
		fireEvent.keyDown(window, { key: "k", ctrlKey: true });

		await user.click(screen.getByRole("button", { name: "Created by" }));
		await user.click(screen.getByRole("menuitemradio", { name: "An Nguyen" }));
		await user.click(screen.getByRole("button", { name: "Teamspace" }));
		await user.click(screen.getByRole("menuitemradio", { name: "Private" }));
		await user.click(screen.getByRole("button", { name: "Edited" }));
		await user.click(screen.getByRole("menuitemradio", { name: "Last 7 days" }));

		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", true, {
			createdBy: "user-a",
			teamspaceId: "private",
			editedWithin: "7d",
		});
		expect(screen.getByRole("button", { name: "Teamspace: Private" })).toBeInTheDocument();
		expect(usePageSearchDialog.getState().open).toBe(true);

		await user.click(screen.getByRole("button", { name: "Teamspace: Private" }));
		await user.click(screen.getByRole("menuitemradio", { name: "All teamspaces" }));
		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", true, {
			createdBy: "user-a",
			editedWithin: "7d",
		});

		await user.click(screen.getByRole("button", { name: "Clear" }));
		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", true, {});
		expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Teamspace" }));
		await user.click(screen.getByRole("menuitemradio", { name: "Marketing" }));
		fireEvent.keyDown(screen.getByRole("button", { name: "Teamspace: Marketing" }), {
			key: "k",
			ctrlKey: true,
		});
		expect(usePageSearchDialog.getState().open).toBe(false);
		fireEvent.keyDown(window, { key: "k", ctrlKey: true });

		expect(searchHook).toHaveBeenLastCalledWith("ws-1", "", true, {});
	});
});
