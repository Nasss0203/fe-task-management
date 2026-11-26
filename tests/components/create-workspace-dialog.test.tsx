import { fireEvent, render, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CreateWorkspaceDialog } from "@/features/workspace-create/ui/CreateWorkspaceDialog";

const createWorkspace = vi.fn();
const onOpenChange = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/entities/workspace/model/workspace.mutations", () => ({
	useCreateWorkspace: () => ({ mutateAsync: createWorkspace }),
	useSelectWorkspace: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useWorkspaceStarters: () => ({
		data: [{ key: "blank", name: "Blank", description: "", pages: [] }],
		isPending: false,
		isError: false,
	}),
}));
vi.mock("@/features/workspace-create/ui/StarterPreview", () => ({
	StarterPreview: () => null,
}));

const apiError = (data: unknown) =>
	new AxiosError("Forbidden", "403", undefined, undefined, {
		status: 403,
		statusText: "Forbidden",
		headers: {},
		config: { headers: new AxiosHeaders() },
		data,
	});

const submit = () => {
	render(<CreateWorkspaceDialog open onOpenChange={onOpenChange} />);
	fireEvent.submit(screen.getByLabelText(/Workspace name/).closest("form")!);
};

describe("CreateWorkspaceDialog", () => {
	beforeEach(() => vi.clearAllMocks());

	it("explains the free workspace limit and stays open", async () => {
		createWorkspace.mockRejectedValue(
			apiError({
				code: "WORKSPACE_LIMIT_EXCEEDED",
				message: "Free workspace limit reached",
				details: { feature: "MAX_FREE_WORKSPACES", limit: 3, usage: 3 },
			}),
		);

		submit();

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"You can own up to 3 free workspaces. Upgrade one of them or delete a workspace to create a new one.",
		);
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it("keeps showing the server message for other errors", async () => {
		createWorkspace.mockRejectedValue(apiError({ message: "Name is too long" }));

		submit();

		expect(await screen.findByRole("alert")).toHaveTextContent("Name is too long");
	});
});
