import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PendingWorkspaceInvite } from "@/entities/workspace-invite/model/workspace-invite.types";
import type { WorkspacePerson } from "@/entities/workspace-member/model/workspace-member.types";
import {
	useWorkspaceAccess,
	useWorkspaces,
} from "@/entities/workspace/model/workspace.queries";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import MembersSection from "@/features/workspace-settings/ui/sections/people/MembersSection";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	replace: vi.fn(),
	setUser: vi.fn(),
	member: {
		getPeople: vi.fn(),
		updateRole: vi.fn(),
		leaveWorkspace: vi.fn(),
		removeMember: vi.fn(),
	},
	invite: { getPendingInvites: vi.fn(), resend: vi.fn(), revoke: vi.fn() },
	workspace: { getAll: vi.fn(), getAccess: vi.fn(), select: vi.fn() },
	auth: {
		user: { id: "me", username: "An", lastActiveWorkspaceId: "ws-1" },
	},
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@/features/auth", () => ({
	useUser: () => ({ ...mocks.auth, setUser: mocks.setUser }),
}));
vi.mock("@/features/auth/model/use-user", () => ({
	useUser: () => ({ ...mocks.auth, setUser: mocks.setUser }),
}));
vi.mock("@/entities/workspace-member/api/workspace-member.api", () => ({
	workspaceMemberApi: mocks.member,
}));
vi.mock("@/entities/workspace-invite/api/workspace-invite.api", () => ({
	workspaceInviteApi: mocks.invite,
}));
vi.mock("@/entities/workspace/api/workspace.api", () => ({
	workspaceApi: mocks.workspace,
}));
vi.mock(
	"@/features/workspace-invite/ui/InviteWorkspaceMembersDialog",
	() => ({
		InviteWorkspaceMembersDialog: ({ open }: { open: boolean }) =>
			open ? <div>Invite form</div> : null,
	}),
);

const person = (
	userId: string,
	fullName: string,
	role: WorkspacePerson["role_name"],
): WorkspacePerson => ({
	id: `membership-${userId}`,
	workspace_id: "ws-1",
	user_id: userId,
	full_name: fullName,
	email: `${userId}@example.com`,
	avatar_url: null,
	membership_type: role ? "MEMBER" : "GUEST",
	role_name: role,
	joinedAt: null,
	lastOpenedAt: null,
});

const invite = (id: string, email: string | null): PendingWorkspaceInvite => ({
	id,
	workspaceId: "ws-1",
	userId: null,
	email,
	roleName: "MEMBER",
	status: "PENDING",
	expiresAt: "2099-01-01T00:00:00.000Z",
	createdAt: "2026-11-01T00:00:00.000Z",
});

let people: WorkspacePerson[];
let workspaces: { id: string; name: string }[];

function AppShell() {
	useWorkspaces();
	useWorkspaceAccess("ws-1");
	return null;
}

async function renderMembers(
	props: Partial<ComponentProps<typeof MembersSection>> = {},
) {
	const user = userEvent.setup();
	renderWithClient(
		<>
			<AppShell />
			<MembersSection
				workspaceId='ws-1'
				currentUserId='me'
				canUpdateMemberRole
				canRemoveMember
				{...props}
			/>
		</>,
	);
	await screen.findByText("me@example.com");
	await waitFor(() => expect(mocks.workspace.getAll).toHaveBeenCalledTimes(1));
	return user;
}

async function choose(
	user: ReturnType<typeof userEvent.setup>,
	name: string,
	action: string,
) {
	await user.click(screen.getByRole("button", { name: `Role for ${name}` }));
	await user.click(await screen.findByRole("menuitem", { name: action }));
}

beforeEach(() => {
	vi.resetAllMocks();
	useSettingsDialog.setState({ open: true });
	people = [
		person("me", "An", "OWNER"),
		person("owner-2", "Bình", "OWNER"),
		person("member-1", "", "MEMBER"),
		person("guest-1", "Chi", null),
	];
	workspaces = [
		{ id: "ws-1", name: "Current" },
		{ id: "ws-2", name: "Next" },
	];
	mocks.member.getPeople.mockImplementation(async () => people);
	mocks.invite.getPendingInvites.mockResolvedValue([
		invite("invite-1", "new@example.com"),
		invite("invite-2", null),
	]);
	mocks.workspace.getAll.mockImplementation(async () => workspaces);
	mocks.workspace.getAccess.mockResolvedValue({ permissions: [] });
	mocks.workspace.select.mockImplementation(async (workspaceId) => ({
		workspaceId,
	}));
	mocks.member.leaveWorkspace.mockImplementation(async () => {
		workspaces = workspaces.filter(({ id }) => id !== "ws-1");
	});
});

describe("finding people", () => {
	it("separates members, guests and invites and searches all three", async () => {
		const user = await renderMembers();
		expect(await screen.findByRole("tab", { name: "Pending (2)" })).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Members (3)" })).toBeInTheDocument();
		expect(screen.getByText("(You)")).toBeInTheDocument();
		expect(screen.queryByText("Chi")).not.toBeInTheDocument();

		const search = screen.getByRole("textbox", { name: "Search workspace people" });
		await user.type(search, "  BÌNH ");
		expect(screen.getByText("Bình")).toBeInTheDocument();
		expect(screen.queryByText("me@example.com")).not.toBeInTheDocument();

		await user.clear(search);
		await user.type(search, "guest-1@");
		expect(screen.getByText("No members found.")).toBeInTheDocument();
		await user.click(screen.getByRole("tab", { name: "Guests (1)" }));
		expect(screen.getByText("Chi")).toBeInTheDocument();

		await user.click(screen.getByRole("tab", { name: "Pending (2)" }));
		expect(screen.getByText("No pending invitations.")).toBeInTheDocument();
		await user.clear(search);
		expect(screen.getByText("new@example.com")).toBeInTheDocument();
		expect(screen.getByText("Email unavailable")).toBeInTheDocument();
	});

	it("reports lists that cannot be loaded", async () => {
		const user = userEvent.setup();
		mocks.member.getPeople.mockRejectedValue(new Error("Forbidden"));
		mocks.invite.getPendingInvites.mockRejectedValue(new Error("Forbidden"));
		renderWithClient(<MembersSection workspaceId='ws-1' currentUserId='me' />);
		expect(
			await screen.findByText("Unable to load workspace people."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("tab", { name: /^Pending/ }));
		expect(
			await screen.findByText("Unable to load pending invitations."),
		).toBeInTheDocument();
	});

	it("shows the invite form only to people who can invite", async () => {
		const user = await renderMembers({ canInviteMembers: true });
		await user.click(screen.getByRole("button", { name: "Add members" }));
		expect(screen.getByText("Invite form")).toBeInTheDocument();
	});

	it("lets someone without permissions manage only themselves", async () => {
		const user = await renderMembers({
			canUpdateMemberRole: false,
			canRemoveMember: false,
		});
		expect(screen.queryByRole("button", { name: "Add members" })).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Role for Bình" }),
		).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Role for An" }));
		expect(await screen.findByRole("menuitem", { name: "Member" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		expect(
			screen.queryByRole("menuitem", { name: "Remove from workspace" }),
		).not.toBeInTheDocument();
	});
});

describe("pending invites", () => {
	const openPending = async () => {
		const user = await renderMembers();
		await user.click(await screen.findByRole("tab", { name: "Pending (2)" }));
		return user;
	};

	it("resends one invite and shows its error on that row", async () => {
		mocks.invite.resend.mockRejectedValueOnce(new Error("Expired"));
		const user = await openPending();
		const [first] = screen.getAllByRole("button", { name: "Resend" });
		await user.click(first);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Unable to resend invitation.",
		);
		expect(mocks.invite.resend).toHaveBeenCalledWith("ws-1", "invite-1");

		mocks.invite.resend.mockResolvedValue(undefined);
		await user.click(screen.getAllByRole("button", { name: "Resend" })[0]);
		await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
		await waitFor(() =>
			expect(mocks.invite.getPendingInvites).toHaveBeenCalledTimes(2),
		);
	});

	it("revokes an invite only after it is confirmed", async () => {
		mocks.invite.revoke.mockRejectedValue(new Error("Forbidden"));
		const user = await openPending();
		await user.click(screen.getAllByRole("button", { name: "Revoke" })[0]);
		let dialog = await screen.findByRole("alertdialog");
		expect(dialog).toHaveTextContent("new@example.com");
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
		expect(mocks.invite.revoke).not.toHaveBeenCalled();

		await user.click(screen.getAllByRole("button", { name: "Revoke" })[1]);
		dialog = await screen.findByRole("alertdialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Revoke invitation" }),
		);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Unable to revoke invitation.",
		);
		expect(mocks.invite.revoke.mock.calls).toEqual([["ws-1", "invite-2"]]);
	});
});

describe("changing roles", () => {
	it("changes another person's role and refreshes the list", async () => {
		mocks.member.updateRole.mockImplementation(async () => {
			people = people.map((item) =>
				item.user_id === "owner-2" ? { ...item, role_name: "MEMBER" } : item,
			);
		});
		const user = await renderMembers();
		await choose(user, "Bình", "Member");
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Role for Bình" }),
			).toHaveTextContent("Member"),
		);
		expect(mocks.member.updateRole).toHaveBeenCalledWith("ws-1", "owner-2", "MEMBER");
	});

	it("does not save the role a person already has", async () => {
		const user = await renderMembers();
		await choose(user, "member-1@example.com", "Member");
		expect(mocks.member.updateRole).not.toHaveBeenCalled();
	});

	it("shows a failed change next to that person", async () => {
		mocks.member.updateRole.mockRejectedValue(new Error("Forbidden"));
		const user = await renderMembers();
		await choose(user, "member-1@example.com", "Workspace owner");
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Unable to change this member's role.",
		);
	});

	it("asks before you give up your owner role, then refreshes your access", async () => {
		mocks.member.updateRole.mockRejectedValueOnce(new Error("Forbidden"));
		const user = await renderMembers();
		const accessCalls = mocks.workspace.getAccess.mock.calls.length;
		await choose(user, "An", "Member");
		const dialog = await screen.findByRole("alertdialog");
		expect(mocks.member.updateRole).not.toHaveBeenCalled();

		const confirm = () =>
			within(dialog).getByRole("button", { name: "Downgrade to member" });
		await user.click(confirm());
		expect(
			await within(dialog).findByText("Unable to change this member's role."),
		).toBeInTheDocument();
		expect(mocks.workspace.getAccess).toHaveBeenCalledTimes(accessCalls);

		mocks.member.updateRole.mockResolvedValue(undefined);
		await user.click(confirm());
		await waitFor(() =>
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
		);
		expect(mocks.member.updateRole).toHaveBeenLastCalledWith("ws-1", "me", "MEMBER");
		expect(mocks.workspace.getAccess).toHaveBeenCalledTimes(accessCalls + 1);
	});

	it("keeps your role when you cancel", async () => {
		const user = await renderMembers();
		await choose(user, "An", "Member");
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Cancel",
			}),
		);
		expect(mocks.member.updateRole).not.toHaveBeenCalled();
	});
});

describe("removing people", () => {
	const remove = async (
		user: ReturnType<typeof userEvent.setup>,
		name: string,
	) => {
		await choose(user, name, "Remove from workspace");
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Remove member" }));
		return dialog;
	};

	it("removes a guest after confirmation", async () => {
		mocks.member.removeMember.mockImplementation(async () => {
			people = people.filter(({ user_id }) => user_id !== "guest-1");
		});
		const user = await renderMembers();
		await user.click(screen.getByRole("tab", { name: "Guests (1)" }));
		await remove(user, "Chi");
		expect(await screen.findByRole("tab", { name: "Guests (0)" })).toBeInTheDocument();
		expect(mocks.member.removeMember).toHaveBeenCalledWith("ws-1", "guest-1");
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
	});

	it.each([
		[
			"the server's reason",
			new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
				data: { message: "This person owns a teamspace" },
			} as AxiosResponse),
			"This person owns a teamspace",
		],
		[
			"a general message without one",
			new Error("Offline"),
			"Unable to remove this person from the workspace.",
		],
	])("stays open and shows %s", async (_name, error, message) => {
		mocks.member.removeMember.mockRejectedValue(error);
		const user = await renderMembers();
		const dialog = await remove(user, "Bình");
		expect(await within(dialog).findByText(message)).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
		await choose(user, "Bình", "Remove from workspace");
		expect(screen.queryByText(message)).not.toBeInTheDocument();
	});

	it("does not let you remove yourself", async () => {
		const user = await renderMembers();
		await user.click(screen.getByRole("button", { name: "Role for An" }));
		expect(
			await screen.findByRole("menuitem", { name: "Leave workspace" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Remove from workspace" }),
		).not.toBeInTheDocument();
	});
});

describe("leaving the workspace", () => {
	const leave = async (user: ReturnType<typeof userEvent.setup>) => {
		await choose(user, "An", "Leave workspace");
		const dialog = await screen.findByRole("alertdialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Leave workspace" }),
		);
		return dialog;
	};

	it("opens the next workspace", async () => {
		const user = await renderMembers();
		await leave(user);
		await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
		expect(mocks.member.leaveWorkspace).toHaveBeenCalledWith("ws-1");
		expect(mocks.workspace.select.mock.calls).toEqual([["ws-2"]]);
		expect(mocks.setUser).toHaveBeenCalledWith({
			...mocks.auth.user,
			lastActiveWorkspaceId: "ws-2",
		});
		expect(useSettingsDialog.getState().open).toBe(false);
	});

	it("still leaves when the next workspace cannot be selected", async () => {
		mocks.workspace.select.mockRejectedValue(new Error("Offline"));
		const user = await renderMembers();
		await leave(user);
		await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
		expect(mocks.setUser.mock.calls).toEqual([
			[{ ...mocks.auth.user, lastActiveWorkspaceId: "ws-2" }],
		]);
	});

	it("never selects the workspace you left when the list cannot refresh", async () => {
		mocks.member.leaveWorkspace.mockImplementation(async () => {
			mocks.workspace.getAll.mockRejectedValue(new Error("Offline"));
		});
		mocks.workspace.select.mockImplementation(async (workspaceId) => {
			if (workspaceId === "ws-1") throw new Error("Forbidden");
			return { workspaceId };
		});
		const user = await renderMembers();
		await leave(user);
		await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
		expect(mocks.workspace.select.mock.calls).toEqual([["ws-2"]]);
		expect(mocks.setUser.mock.calls).toEqual([
			[{ ...mocks.auth.user, lastActiveWorkspaceId: "ws-2" }],
		]);
	});

	it("warns the last owner and clears the active workspace when none is left", async () => {
		people = [person("me", "An", "OWNER"), person("member-1", "Bình", "MEMBER")];
		workspaces = [{ id: "ws-1", name: "Current" }];
		const user = await renderMembers();
		await choose(user, "An", "Leave workspace");
		const dialog = await screen.findByRole("alertdialog");
		expect(dialog).toHaveTextContent("Leaving will delete the workspace.");
		expect(mocks.member.leaveWorkspace).not.toHaveBeenCalled();
		await user.click(
			within(dialog).getByRole("button", { name: "Leave and delete" }),
		);
		await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
		expect(mocks.workspace.select).not.toHaveBeenCalled();
		expect(mocks.setUser).toHaveBeenCalledWith({
			...mocks.auth.user,
			lastActiveWorkspaceId: null,
		});
	});

	it("changes nothing when leaving fails", async () => {
		mocks.member.leaveWorkspace.mockRejectedValue(new Error("Forbidden"));
		const user = await renderMembers();
		const dialog = await leave(user);
		expect(
			await within(dialog).findByText(
				"Unable to leave this workspace. Please try again.",
			),
		).toBeInTheDocument();
		expect(mocks.workspace.select).not.toHaveBeenCalled();
		expect(mocks.setUser).not.toHaveBeenCalled();
		expect(mocks.replace).not.toHaveBeenCalled();
		expect(useSettingsDialog.getState().open).toBe(true);
	});
});
