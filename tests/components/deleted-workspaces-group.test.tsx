import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DeletedWorkspacesGroup from "@/features/workspace-settings/ui/sections/DeletedWorkspacesGroup";

const mocks = vi.hoisted(() => ({
	workspaces: [] as Array<Record<string, unknown>>,
	restore: vi.fn(),
	remove: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
	toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useDeletedWorkspaces: () => ({ data: mocks.workspaces }),
}));

vi.mock("@/entities/workspace/model/workspace.mutations", () => ({
	useRestoreWorkspace: () => ({ mutate: mocks.restore, isPending: false }),
	useRemoveWorkspaceFromTrash: () => ({ mutate: mocks.remove, isPending: false }),
}));

const oldTeam = {
	id: "ws-old",
	name: "Old team",
	icon: null,
	deletedAt: "2026-12-10T00:00:00.000Z",
};

describe("DeletedWorkspacesGroup", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.workspaces = [oldTeam];
	});

	it("renders nothing when no workspace is in Trash", () => {
		mocks.workspaces = [];
		const { container } = render(<DeletedWorkspacesGroup />);
		expect(container).toBeEmptyDOMElement();
	});

	it("restores a deleted workspace", async () => {
		mocks.restore.mockImplementation((_id, options) => options.onSuccess());
		render(<DeletedWorkspacesGroup />);

		expect(screen.getByText("Old team")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Restore" }));

		expect(mocks.restore).toHaveBeenCalledWith("ws-old", expect.any(Object));
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Restored Old team");
	});

	it("shows the API error when restoring is refused", async () => {
		mocks.restore.mockImplementation((_id, options) =>
			options.onError(new Error("Forbidden")),
		);
		render(<DeletedWorkspacesGroup />);

		await userEvent.click(screen.getByRole("button", { name: "Restore" }));

		expect(mocks.toastError).toHaveBeenCalledTimes(1);
	});

	it("asks before removing a workspace from Trash", async () => {
		render(<DeletedWorkspacesGroup />);

		await userEvent.click(screen.getByRole("button", { name: "Remove from Trash" }));
		expect(mocks.remove).not.toHaveBeenCalled();
		expect(
			await screen.findByText(/Its data is not deleted/),
		).toBeInTheDocument();

		const dialogButtons = screen.getAllByRole("button", { name: "Remove from Trash" });
		await userEvent.click(dialogButtons[dialogButtons.length - 1]);

		await waitFor(() =>
			expect(mocks.remove).toHaveBeenCalledWith("ws-old", expect.any(Object)),
		);
	});
});
