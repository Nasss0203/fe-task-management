import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useWorkspaces } from "@/entities/workspace/model/workspace.queries";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import { SecurityPage } from "@/features/workspace-settings/ui/SecurityPage";
import ProfileSection from "@/features/workspace-settings/ui/sections/ProfileSection";
import WorkspaceSection from "@/features/workspace-settings/ui/sections/WorkspaceSection";
import { stubEmojiPickerLayout } from "../utils/emoji-picker";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	replace: vi.fn(),
	toast: { success: vi.fn(), error: vi.fn() },
	logout: vi.fn(),
	setUser: vi.fn(),
	user: undefined as Record<string, unknown> | undefined,
	account: {
		get: vi.fn(),
		updateUsername: vi.fn(),
		uploadAvatar: vi.fn(),
		removeAvatar: vi.fn(),
		changePassword: vi.fn(),
	},
	workspace: {
		getAll: vi.fn(),
		getById: vi.fn(),
		getAccess: vi.fn(),
		select: vi.fn(),
		update: vi.fn(),
		moveToTrash: vi.fn(),
	},
}));

vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: mocks.user, setUser: mocks.setUser }),
	useLogout: () => ({ mutate: mocks.logout, isPending: false }),
}));
vi.mock("@/features/auth/model/use-user", () => ({
	useUser: () => ({ user: mocks.user, setUser: mocks.setUser }),
}));
vi.mock("@/entities/user/api/account.api", () => ({
	accountApi: mocks.account,
}));
vi.mock("@/entities/workspace/api/workspace.api", () => ({
	workspaceApi: mocks.workspace,
}));
vi.mock(
	"@/features/workspace-settings/ui/sections/WorkspaceExportGroup",
	() => ({ default: () => <div>Workspace export</div> }),
);

const apiError = (message: string) =>
	new AxiosError("Bad request", "ERR_BAD_REQUEST", undefined, undefined, {
		data: { message },
	} as AxiosResponse);

beforeEach(() => {
	vi.resetAllMocks();
	mocks.user = {
		id: "me",
		username: "an",
		email: "an@example.com",
		avatarUrl: null,
		lastActiveWorkspaceId: "ws-1",
		createdAt: "2026-01-02T00:00:00.000Z",
	};
});

describe("profile", () => {
	const account = {
		id: "me",
		username: "an",
		email: "an@example.com",
		avatarUrl: null,
		hasPassword: true,
	};

	beforeEach(() => mocks.account.get.mockResolvedValue(account));

	function renderProfile() {
		const user = userEvent.setup({ applyAccept: false });
		return { user, ...renderWithClient(<ProfileSection />) };
	}

	const nameInput = () => screen.getByRole("textbox", { name: "Display name" });

	it("shows nothing until the user is known", () => {
		mocks.user = undefined;
		expect(renderProfile().container).toBeEmptyDOMElement();
	});

	it("saves a trimmed name once and updates the signed-in user", async () => {
		mocks.account.updateUsername.mockResolvedValue({ ...account, username: "an.nam" });
		const { user } = renderProfile();
		await user.clear(nameInput());
		await user.type(nameInput(), "  an.nam {Enter}");
		await waitFor(() =>
			expect(mocks.toast.success).toHaveBeenCalledWith("Display name updated"),
		);
		expect(mocks.account.updateUsername.mock.calls).toEqual([["an.nam"]]);
		expect(mocks.setUser).toHaveBeenCalledWith({
			...mocks.user,
			username: "an.nam",
		});
	});

	it("restores a blank, unchanged or cancelled name without saving", async () => {
		const { user } = renderProfile();
		await user.clear(nameInput());
		await user.tab();
		expect(nameInput()).toHaveValue("an");
		await user.type(nameInput(), "  {Enter}");
		expect(nameInput()).toHaveValue("an");
		await user.type(nameInput(), "other{Escape}");
		expect(nameInput()).toHaveValue("an");
		await user.tab();
		expect(mocks.account.updateUsername).not.toHaveBeenCalled();
	});

	it("refuses a name without a letter before saving", async () => {
		const { user } = renderProfile();
		await user.clear(nameInput());
		await user.type(nameInput(), "12345{Enter}");
		expect(mocks.toast.error).toHaveBeenCalledWith(
			"Display name must contain at least one letter.",
		);
		expect(nameInput()).toHaveValue("an");
		expect(mocks.account.updateUsername).not.toHaveBeenCalled();
	});

	it("restores the name and shows the server's reason when saving fails", async () => {
		mocks.account.updateUsername.mockRejectedValue(apiError("Name is taken"));
		const { user } = renderProfile();
		await user.type(nameInput(), "1{Enter}");
		await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledWith("Name is taken"));
		expect(nameInput()).toHaveValue("an");
		expect(mocks.setUser).not.toHaveBeenCalled();
	});

	it.each([
		["a file that is not an accepted image", new File(["x"], "a.gif", { type: "image/gif" }), "Use a PNG, JPEG or WebP image."],
		["an image over 2 MB", new File([new Uint8Array(2 * 1024 * 1024 + 1)], "a.png", { type: "image/png" }), "Image must be at most 2 MB."],
	])("rejects %s before uploading it", async (_name, file, message) => {
		const { user, container } = renderProfile();
		await user.upload(
			container.querySelector<HTMLInputElement>('input[type="file"]')!,
			file,
		);
		expect(mocks.toast.error).toHaveBeenCalledWith(message);
		expect(mocks.account.uploadAvatar).not.toHaveBeenCalled();
	});

	it("uploads an image of exactly 2 MB", async () => {
		const file = new File([new Uint8Array(2 * 1024 * 1024)], "a.webp", {
			type: "image/webp",
		});
		mocks.account.uploadAvatar.mockResolvedValue({
			...account,
			avatarUrl: "https://example.com/a.webp",
		});
		const { user, container } = renderProfile();
		const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
		const picker = vi.spyOn(input, "click");
		await user.click(screen.getAllByRole("button", { name: "Change photo" })[1]);
		expect(picker).toHaveBeenCalledTimes(1);

		await user.upload(input, file);
		await waitFor(() =>
			expect(mocks.toast.success).toHaveBeenCalledWith("Photo updated"),
		);
		expect(mocks.account.uploadAvatar.mock.calls[0][0]).toBe(file);
		expect(mocks.setUser).toHaveBeenCalledWith({
			...mocks.user,
			avatarUrl: "https://example.com/a.webp",
		});
	});

	it("reports a photo that could not be uploaded", async () => {
		mocks.account.uploadAvatar.mockRejectedValue(new Error("Offline"));
		const { user, container } = renderProfile();
		await user.upload(
			container.querySelector<HTMLInputElement>('input[type="file"]')!,
			new File(["x"], "a.png", { type: "image/png" }),
		);
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Could not upload the photo."),
		);
	});

	it("removes only an existing photo and reports a failure", async () => {
		mocks.user = { ...mocks.user, avatarUrl: "https://example.com/a.png" };
		mocks.account.removeAvatar
			.mockRejectedValueOnce(new Error("Offline"))
			.mockResolvedValue(account);
		const { user } = renderProfile();
		const remove = screen.getByRole("button", { name: "Remove photo" });
		await user.click(remove);
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Could not remove the photo."),
		);
		expect(mocks.setUser).not.toHaveBeenCalled();
		await waitFor(() => expect(remove).toBeEnabled());
		await user.click(remove);
		await waitFor(() =>
			expect(mocks.setUser).toHaveBeenCalledWith({ ...mocks.user, avatarUrl: null }),
		);
	});

	it("does not offer to remove a missing photo, and can log out", async () => {
		const { user } = renderProfile();
		expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Log out" }));
		expect(mocks.logout).toHaveBeenCalledTimes(1);
	});

	it.each([
		[true, "Change password"],
		[false, "Set password"],
	])("leaves for the security page when hasPassword is %s", async (hasPassword, name) => {
		mocks.account.get.mockResolvedValue({ ...account, hasPassword });
		useSettingsDialog.setState({ open: true });
		const { user } = renderProfile();
		const link = await screen.findByRole("link", { name });
		expect(link).toHaveAttribute("href", "/settings/security");
		expect(screen.queryByPlaceholderText("Current password")).not.toBeInTheDocument();
		link.addEventListener("click", (event) => event.preventDefault());
		await user.click(link);
		expect(useSettingsDialog.getState().open).toBe(false);
	});

	describe("security page", () => {
		const renderSecurity = () => ({
			user: userEvent.setup(),
			...renderWithClient(<SecurityPage />),
		});

		const fill = async (
			user: ReturnType<typeof userEvent.setup>,
			next: string,
			confirm: string,
		) => {
			for (const [label, value] of [
				["New password (min. 6 characters)", next],
				["Confirm new password", confirm],
			]) {
				await user.clear(screen.getByPlaceholderText(label));
				await user.type(screen.getByPlaceholderText(label), value);
			}
			await user.click(screen.getByRole("button", { name: "Save password" }));
		};

		it("checks the length and the two entries before saving", async () => {
			mocks.account.changePassword.mockResolvedValue(undefined);
			const { user } = renderSecurity();
			await user.type(await screen.findByPlaceholderText("Current password"), "old-one");
			expect(screen.getByRole("link", { name: "Reset via email" })).toHaveAttribute(
				"href",
				"/forgot-password",
			);

			await fill(user, "12345", "12345");
			expect(screen.getByRole("alert")).toHaveTextContent(
				"New password must be at least 6 characters.",
			);
			await fill(user, "123456", "123457");
			expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match.");
			expect(mocks.account.changePassword).not.toHaveBeenCalled();

			await fill(user, "123456", "123456");
			await waitFor(() =>
				expect(mocks.toast.success).toHaveBeenCalledWith("Password changed"),
			);
			expect(mocks.account.changePassword.mock.calls[0][0]).toEqual({
				currentPassword: "old-one",
				newPassword: "123456",
			});
			expect(screen.getByPlaceholderText("Current password")).toHaveValue("");
		});

		it("sets a first password without asking for a current one", async () => {
			mocks.account.get.mockResolvedValue({ ...account, hasPassword: false });
			mocks.account.changePassword.mockResolvedValue(undefined);
			const { user } = renderSecurity();
			await screen.findByRole("heading", { name: "Set password" });
			expect(screen.queryByPlaceholderText("Current password")).not.toBeInTheDocument();
			await fill(user, "123456", "123456");
			await waitFor(() =>
				expect(mocks.toast.success).toHaveBeenCalledWith("Password set"),
			);
			expect(mocks.account.changePassword.mock.calls[0][0]).toEqual({
				currentPassword: undefined,
				newPassword: "123456",
			});
			expect(
				await screen.findByRole("heading", { name: "Change password" }),
			).toBeInTheDocument();
		});

		it("keeps the form filled with the server's reason, then clears it on Cancel", async () => {
			mocks.account.changePassword.mockRejectedValue(
				apiError("Current password is wrong"),
			);
			const { user } = renderSecurity();
			await user.type(await screen.findByPlaceholderText("Current password"), "wrong");
			await fill(user, "123456", "123456");
			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Current password is wrong",
			);
			expect(screen.getByPlaceholderText("Current password")).toHaveValue("wrong");
			await user.click(screen.getByRole("button", { name: "Cancel" }));
			expect(screen.queryByRole("alert")).not.toBeInTheDocument();
			expect(
				screen.getByPlaceholderText("New password (min. 6 characters)"),
			).toHaveValue("");
		});

		it("shows no form until the account is known, and can try again", async () => {
			mocks.account.get.mockRejectedValueOnce(apiError("Down"));
			const { user } = renderSecurity();
			expect(screen.getByRole("status")).toBeInTheDocument();
			expect(screen.queryByRole("button", { name: "Save password" })).not.toBeInTheDocument();
			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Could not load your account.",
			);
			await user.click(screen.getByRole("button", { name: "Try again" }));
			expect(
				await screen.findByRole("button", { name: "Save password" }),
			).toBeInTheDocument();
		});
	});
});

describe("workspace", () => {
	const workspace = {
		id: "ws-1",
		name: "Studio",
		icon: "🚀",
		createdAt: "2026-01-02T00:00:00.000Z",
		updatedAt: "2026-02-03T00:00:00.000Z",
	};
	let workspaces: { id: string; name: string }[];

	function AppShell() {
		useWorkspaces();
		return null;
	}

	async function renderWorkspace(
		permissions = ["workspace.update", "workspace.delete"],
		membershipType = "MEMBER",
	) {
		mocks.workspace.getAccess.mockResolvedValue({
			membership_type: membershipType,
			permissions,
		});
		const user = userEvent.setup();
		renderWithClient(
			<>
				<AppShell />
				<WorkspaceSection workspaceId='ws-1' />
			</>,
		);
		await screen.findByText("ws-1");
		await waitFor(() => expect(mocks.workspace.getAll).toHaveBeenCalled());
		return user;
	}

	const nameInput = () => screen.getByRole("textbox", { name: "Workspace name" });

	beforeEach(() => {
		useSettingsDialog.setState({ open: true });
		workspaces = [
			{ id: "ws-1", name: "Studio" },
			{ id: "ws-2", name: "Next" },
		];
		mocks.workspace.getById.mockResolvedValue(workspace);
		mocks.workspace.getAll.mockImplementation(async () => workspaces);
		mocks.workspace.update.mockResolvedValue(workspace);
		mocks.workspace.select.mockImplementation(async (workspaceId) => ({
			workspaceId,
		}));
		mocks.workspace.moveToTrash.mockImplementation(async () => {
			workspaces = workspaces.filter(({ id }) => id !== "ws-1");
		});
	});

	it("only lets people with permission change or trash the workspace", async () => {
		await renderWorkspace([], "GUEST");
		expect(nameInput()).toBeDisabled();
		expect(screen.getByRole("button", { name: "Change workspace icon" })).toBeDisabled();
		expect(screen.queryByRole("button", { name: "Move to trash" })).not.toBeInTheDocument();
		expect(screen.queryByText("Workspace export")).not.toBeInTheDocument();
		expect(
			screen.getByText("Only workspace owners can rename the workspace."),
		).toBeInTheDocument();
	});

	it("lets members export without giving them other actions", async () => {
		await renderWorkspace([], "MEMBER");
		expect(await screen.findByText("Workspace export")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Move to trash" })).not.toBeInTheDocument();
	});

	it("saves a trimmed name and ignores a blank or cancelled one", async () => {
		const user = await renderWorkspace();
		await waitFor(() => expect(nameInput()).toBeEnabled());
		await user.clear(nameInput());
		await user.tab();
		expect(nameInput()).toHaveValue("Studio");
		await user.type(nameInput(), " 2{Escape}");
		expect(nameInput()).toHaveValue("Studio");
		await user.tab();
		expect(mocks.workspace.update).not.toHaveBeenCalled();

		await user.type(nameInput(), " Two {Enter}");
		await waitFor(() =>
			expect(mocks.toast.success).toHaveBeenCalledWith("Workspace renamed"),
		);
		expect(mocks.workspace.update.mock.calls).toEqual([
			["ws-1", { name: "Studio Two" }],
		]);
	});

	it("restores the name and shows the server's reason when renaming fails", async () => {
		mocks.workspace.update.mockRejectedValue(apiError("Name is too long"));
		const user = await renderWorkspace();
		await waitFor(() => expect(nameInput()).toBeEnabled());
		await user.type(nameInput(), "!{Enter}");
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Name is too long"),
		);
		expect(nameInput()).toHaveValue("Studio");
	});

	it("changes or removes the icon but does not save the same one", async () => {
		stubEmojiPickerLayout();
		const user = await renderWorkspace();
		const icon = screen.getByRole("button", { name: "Change workspace icon" });
		const openPicker = async () => {
			await waitFor(() => expect(icon).toBeEnabled());
			await user.click(icon);
			return screen.findByRole("dialog", { name: "Pick an icon" });
		};
		const pick = async (name: string) => {
			const picker = await openPicker();
			await user.click(await within(picker).findByRole("searchbox"));
			await user.paste(name);
			await user.click(await within(picker).findByRole("gridcell", { name }));
		};
		await pick("Rocket");
		expect(mocks.workspace.update).not.toHaveBeenCalled();
		await pick("Bullseye");
		await waitFor(() =>
			expect(mocks.workspace.update).toHaveBeenLastCalledWith("ws-1", { icon: "🎯" }),
		);
		mocks.workspace.update.mockRejectedValue(new Error("Offline"));
		await user.click(within(await openPicker()).getByRole("button", { name: "Remove" }));
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Could not update the icon."),
		);
		expect(mocks.workspace.update).toHaveBeenLastCalledWith("ws-1", { icon: null });
	});

	it("copies the workspace id and reports when it cannot", async () => {
		const user = await renderWorkspace();
		const copy = screen.getByRole("button", { name: "Copy workspace ID" });
		await user.click(copy);
		await expect(navigator.clipboard.readText()).resolves.toBe("ws-1");
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Denied"));
		await user.click(copy);
		await waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith("Could not copy to clipboard"),
		);
	});

	describe("moving it to trash", () => {
		const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
			await user.click(await screen.findByRole("button", { name: "Move to trash" }));
			const dialog = await screen.findByRole("alertdialog");
			return {
				dialog,
				input: within(dialog).getByRole("textbox"),
				confirm: within(dialog).getByRole("button", { name: "Move to trash" }),
			};
		};

		it("needs the exact name and forgets it after cancelling", async () => {
			const user = await renderWorkspace();
			const first = await openDialog(user);
			for (const value of ["studio", "Studi", "Studio 2"]) {
				await user.clear(first.input);
				await user.type(first.input, value);
				expect(first.confirm).toBeDisabled();
			}
			await user.clear(first.input);
			await user.type(first.input, "Studio");
			expect(first.confirm).toBeEnabled();
			await user.click(within(first.dialog).getByRole("button", { name: "Cancel" }));

			const second = await openDialog(user);
			expect(second.input).toHaveValue("");
			expect(second.confirm).toBeDisabled();
			expect(mocks.workspace.moveToTrash).not.toHaveBeenCalled();
		});

		const trash = async () => {
			const user = await renderWorkspace();
			const { input, confirm } = await openDialog(user);
			await user.type(input, "Studio");
			await user.click(confirm);
		};

		it("opens the next workspace", async () => {
			await trash();
			await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
			expect(mocks.workspace.moveToTrash).toHaveBeenCalledWith("ws-1");
			expect(mocks.workspace.select.mock.calls).toEqual([["ws-2"]]);
			expect(mocks.toast.success).toHaveBeenCalledWith("Workspace moved to trash");
			expect(useSettingsDialog.getState().open).toBe(false);
		});

		it("never selects the trashed workspace when the list cannot refresh", async () => {
			mocks.workspace.moveToTrash.mockImplementation(async () => {
				mocks.workspace.getAll.mockRejectedValue(new Error("Offline"));
			});
			mocks.workspace.select.mockRejectedValue(new Error("Offline"));
			await trash();
			await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
			expect(mocks.workspace.select.mock.calls).toEqual([["ws-2"]]);
			expect(mocks.setUser.mock.calls).toEqual([
				[{ ...mocks.user, lastActiveWorkspaceId: "ws-2" }],
			]);
		});

		it("clears the active workspace when none is left", async () => {
			workspaces = [{ id: "ws-1", name: "Studio" }];
			await trash();
			await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
			expect(mocks.workspace.select).not.toHaveBeenCalled();
			expect(mocks.setUser).toHaveBeenCalledWith({
				...mocks.user,
				lastActiveWorkspaceId: null,
			});
		});

		it("stays in the workspace when trashing it fails", async () => {
			mocks.workspace.moveToTrash.mockRejectedValue(apiError("Not allowed"));
			await trash();
			await waitFor(() =>
				expect(mocks.toast.error).toHaveBeenCalledWith("Not allowed"),
			);
			expect(mocks.workspace.select).not.toHaveBeenCalled();
			expect(mocks.replace).not.toHaveBeenCalled();
			expect(screen.getByRole("alertdialog")).toBeInTheDocument();
		});
	});
});
