import { render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DeletedWorkspacesGroup from "@/features/workspace-settings/ui/sections/DeletedWorkspacesGroup";

const mocks = vi.hoisted(() => ({
	workspaces: [] as Array<Record<string, unknown>>,
	restore: vi.fn(),
	remove: vi.fn(),
	purge: vi.fn(),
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
	usePermanentlyDeleteWorkspace: () => ({ mutate: mocks.purge, isPending: false }),
}));

const oldTeam = {
	id: "ws-old",
	name: "Old team",
	icon: null,
	deletedAt: "2026-12-10T00:00:00.000Z",
	role: "MEMBER",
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

	it("hides permanent deletion from members", () => {
		render(<DeletedWorkspacesGroup />);

		expect(
			screen.queryByRole("button", { name: "Delete permanently" }),
		).not.toBeInTheDocument();
	});

	it("deletes permanently only after the owner types the workspace name", async () => {
		mocks.workspaces = [{ ...oldTeam, role: "OWNER" }];
		mocks.purge.mockImplementation((_id, options) => options.onSuccess());
		render(<DeletedWorkspacesGroup />);

		await userEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
		const dialogButtons = screen.getAllByRole("button", { name: "Delete permanently" });
		const confirm = dialogButtons[dialogButtons.length - 1];
		expect(confirm).toBeDisabled();

		const nameInput = screen.getByLabelText(/Type "Old team" to confirm/);
		await userEvent.type(nameInput, "Old tea");
		expect(confirm).toBeDisabled();
		await userEvent.type(nameInput, "m");
		expect(confirm).toBeEnabled();
		await userEvent.click(confirm);

		expect(mocks.purge).toHaveBeenCalledWith("ws-old", expect.any(Object));
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Deleted Old team permanently");
	});

	it("explains why a workspace with an active paid plan cannot be deleted", async () => {
		mocks.workspaces = [{ ...oldTeam, role: "OWNER" }];
		mocks.purge.mockImplementation((_id, options) =>
			options.onError(
				new AxiosError("Conflict", "409", undefined, undefined, {
					status: 409,
					data: { code: "WORKSPACE_PURGE_PAID_PLAN_ACTIVE" },
				} as never),
			),
		);
		render(<DeletedWorkspacesGroup />);

		await userEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
		await userEvent.type(screen.getByLabelText(/to confirm/), "Old team");
		const dialogButtons = screen.getAllByRole("button", { name: "Delete permanently" });
		await userEvent.click(dialogButtons[dialogButtons.length - 1]);

		expect(mocks.toastError).toHaveBeenCalledWith(
			expect.stringContaining("paid plan of this workspace is still active"),
		);
	});
});
