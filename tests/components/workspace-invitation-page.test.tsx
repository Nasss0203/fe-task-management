import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import { workspaceInviteApi } from "@/entities/workspace-invite/api/workspace-invite.api";
import { WorkspaceInvitationPage } from "@/features/workspace-invite/ui/workspace-invitation-page";

import { renderWithClient } from "../utils/test-utils";

vi.mock("@/entities/workspace-invite/api/workspace-invite.api", () => ({
	workspaceInviteApi: { accept: vi.fn(), decline: vi.fn() },
}));
vi.mock("next/link", () => ({
	default: ({ href, children }: { href: string; children: ReactNode }) => (
		<a href={href}>{children}</a>
	),
}));

const location = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", async (importOriginal) => ({
	...(await importOriginal<typeof import("next/navigation")>()),
	useSearchParams: () => new URLSearchParams(location.search),
}));

const api = vi.mocked(workspaceInviteApi);
const TOKEN = "3f0c1a52-7d7e-4b0e-9a57-0d5f8f6a1c11";

function apiError(status: number, data: unknown = { message: "Raw backend text" }) {
	return new AxiosError("failed", undefined, undefined, undefined, {
		status,
		data,
	} as AxiosResponse);
}

const acceptButton = () => screen.getByRole("button", { name: "Accept" });
const declineButton = () => screen.getByRole("button", { name: "Decline" });

describe("WorkspaceInvitationPage", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		location.search = `token=${TOKEN}`;
	});

	it("waits for a click before answering the invitation", () => {
		renderWithClient(<WorkspaceInvitationPage />);

		expect(acceptButton()).toBeEnabled();
		expect(declineButton()).toBeEnabled();
		expect(api.accept).not.toHaveBeenCalled();
		expect(api.decline).not.toHaveBeenCalled();
	});

	it("accepts once and refreshes the workspace list", async () => {
		api.accept.mockResolvedValue();
		const { queryClient } = renderWithClient(<WorkspaceInvitationPage />);
		const invalidate = vi.spyOn(queryClient, "invalidateQueries");

		await userEvent.dblClick(acceptButton());

		expect(await screen.findByText("You joined the workspace")).toBeInTheDocument();
		expect(api.accept).toHaveBeenCalledExactlyOnceWith(TOKEN);
		expect(invalidate).toHaveBeenCalledWith({ queryKey: workspaceKeys.all });
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("locks both answers while one is being sent", async () => {
		api.accept.mockReturnValue(new Promise(() => {}));
		renderWithClient(<WorkspaceInvitationPage />);

		await userEvent.click(acceptButton());

		expect(screen.getByRole("button", { name: "Accepting..." })).toBeDisabled();
		expect(declineButton()).toBeDisabled();
	});

	it("declines once", async () => {
		api.decline.mockResolvedValue();
		renderWithClient(<WorkspaceInvitationPage />);

		await userEvent.click(declineButton());

		expect(await screen.findByText("Invitation declined")).toBeInTheDocument();
		expect(api.decline).toHaveBeenCalledExactlyOnceWith(TOKEN);
		expect(api.accept).not.toHaveBeenCalled();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it.each(["", "token=", "token=not-a-uuid", `token=${TOKEN}x`])(
		"rejects a missing or malformed token: %s",
		(search) => {
			location.search = search;

			renderWithClient(<WorkspaceInvitationPage />);

			expect(screen.getByText("This invite link is not valid")).toBeInTheDocument();
			expect(screen.queryByRole("button")).not.toBeInTheDocument();
		},
	);

	it.each([
		[400, /has expired, was revoked or was already answered/],
		[403, /was sent to another email/],
		[404, /does not exist/],
	])("explains a %i answer without the backend text", async (status, reason) => {
		api.accept.mockRejectedValue(apiError(status));
		renderWithClient(<WorkspaceInvitationPage />);

		await userEvent.click(acceptButton());

		expect(await screen.findByText(reason)).toBeInTheDocument();
		expect(screen.queryByText(/Raw backend text/)).not.toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it.each([
		["a server error", apiError(500)],
		["a lost connection", new AxiosError("Network Error")],
		[
			"a full workspace",
			apiError(403, {
				code: "WORKSPACE_LIMIT_EXCEEDED",
				details: { feature: "MAX_MEMBERS", limit: 5 },
			}),
		],
	])("lets the user try again after %s", async (_name, error) => {
		api.accept.mockRejectedValueOnce(error).mockResolvedValueOnce();
		renderWithClient(<WorkspaceInvitationPage />);

		await userEvent.click(acceptButton());
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Unable to send your answer. Please try again.",
		);

		await waitFor(() => expect(acceptButton()).toBeEnabled());
		await userEvent.click(acceptButton());
		expect(await screen.findByText("You joined the workspace")).toBeInTheDocument();
	});
});
