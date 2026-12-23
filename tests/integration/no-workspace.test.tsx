import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
	DeletedWorkspace,
	Workspace,
} from "@/entities/workspace/model/workspace.types";
import { setStoredUser } from "@/features/auth/lib/auth-storage";
import { WorkspaceHome } from "@/widgets/workspace-home";
import { AppSidebar } from "@/widgets/workspace-sidebar/ui/app-sidebar";
import { SidebarProvider } from "@/widgets/workspace-sidebar/ui/sidebar";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	get: vi.fn(),
	patch: vi.fn(),
	post: vi.fn(),
	push: vi.fn(),
	prefetch: vi.fn(),
	logout: vi.fn(),
}));

vi.mock("@/shared/api/api-client", () => ({
	default: mocks,
	refreshAccessToken: vi.fn(),
}));
vi.mock("next/navigation", () => ({
	usePathname: () => "/dashboard",
	useRouter: () => ({ push: mocks.push, prefetch: mocks.prefetch }),
}));
vi.mock("@/features/auth/model/auth-session", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/auth/model/auth-session")
	>()),
	useAuthSessionSnapshot: () => ({
		isBootstrapping: false,
		isBootstrapped: true,
		isAuthenticated: true,
	}),
}));
vi.mock("@/features/auth", async () => ({
	useUser: (await import("@/features/auth/model/use-user")).useUser,
	useLogout: () => ({ mutate: mocks.logout, isPending: false }),
}));
vi.mock("@/features/workspace-settings", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/features/workspace-settings")>()),
	SettingsDialog: ({ personalOnly }: { personalOnly?: boolean }) => (
		<div data-testid='settings-dialog' data-personal={String(personalOnly)} />
	),
}));

const EMPTY_TITLE = "You don't have a workspace yet";

const created: Workspace = {
	id: "ws-new",
	name: "Fresh start",
	slug: "fresh-start",
	layoutMode: "tabs",
	createdAt: "2026-12-23T00:00:00.000Z",
	updatedAt: "2026-12-23T00:00:00.000Z",
	deletedAt: null,
	deletedBy: null,
	createdBy: "user-1",
	membershipType: "MEMBER",
};

const trashed: DeletedWorkspace = {
	...created,
	id: "ws-old",
	name: "Old team",
	deletedAt: "2026-12-20T00:00:00.000Z",
	role: "OWNER",
};

let workspaces: Workspace[];
let trash: DeletedWorkspace[];
let workspacesReply: () => Promise<Workspace[]>;

function reply(url: string) {
	if (url === "/workspaces") return workspacesReply();
	if (url === "/workspaces/trash") return trash;
	if (url === "/workspaces/starters") {
		return [
			{
				key: "blank",
				title: "Blank",
				description: "",
				icon: "📄",
				defaultName: "Workspace",
				pages: [],
			},
		];
	}
	const [, , id, resource] = url.split("/");
	const workspace = workspaces.find((item) => item.id === id);
	if (url.startsWith("/workspaces/") && workspace) {
		if (!resource) return workspace;
		if (resource === "access") {
			return {
				user_id: "user-1",
				workspace_id: id,
				membership_type: "MEMBER",
				roles: ["OWNER"],
				permissions: [],
			};
		}
	}
	if (url.startsWith("/activity/")) return { items: [], nextCursor: null };
	if (url === "/notifications/unread-count") return { count: 0 };
	return [];
}

function renderApp() {
	setStoredUser({
		id: "user-1",
		username: "nam",
		email: "nam@example.test",
		lastActiveWorkspaceId: null,
	});
	return renderWithClient(
		<SidebarProvider>
			<AppSidebar />
			<main>
				<WorkspaceHome />
			</main>
		</SidebarProvider>,
	);
}

async function submitNewWorkspace(user: ReturnType<typeof userEvent.setup>) {
	const dialog = await screen.findByRole("dialog");
	const submit = await within(dialog).findByRole("button", { name: /^Create/ });
	await waitFor(() => expect(submit).toBeEnabled());
	await user.type(within(dialog).getByLabelText(/Workspace name/), created.name);
	await user.click(submit);
}

async function expectWorkspaceOpened(name: string) {
	expect(
		await screen.findByRole("heading", { name, level: 1 }),
	).toBeInTheDocument();
	expect(
		await screen.findByRole("button", { name: new RegExp(name) }),
	).toBeInTheDocument();
	expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument();
}

beforeEach(() => {
	vi.clearAllMocks();
	localStorage.clear();
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		})),
	);
	workspaces = [];
	trash = [];
	workspacesReply = async () => [...workspaces];
	mocks.get.mockImplementation(async (url: string) => ({
		data: { data: await reply(url) },
	}));
	mocks.post.mockImplementation(async (url: string) => {
		if (url !== "/workspaces") throw new Error(`Unexpected POST ${url}`);
		workspaces = [created];
		return { data: { data: created } };
	});
	mocks.patch.mockImplementation(async (url: string) => {
		const id = url.split("/")[2];
		if (url.endsWith("/restore")) {
			workspaces = trash.filter((item) => item.id === id);
			trash = trash.filter((item) => item.id !== id);
		}
		return { data: { data: { workspaceId: id } } };
	});
});

afterEach(() => vi.unstubAllGlobals());

describe("user without any workspace", () => {
	it("explains the empty dashboard and keeps the menu and the inbox", async () => {
		const user = userEvent.setup();
		renderApp();

		expect(
			await screen.findByRole("heading", { name: EMPTY_TITLE, level: 1 }),
		).toBeInTheDocument();
		expect(screen.queryByText("Overview")).not.toBeInTheDocument();
		expect(screen.getByText("Inbox")).toBeInTheDocument();
		expect(screen.getByTestId("settings-dialog")).toHaveAttribute(
			"data-personal",
			"true",
		);

		await user.click(screen.getByRole("button", { name: "nam@example.test" }));
		await user.click(await screen.findByRole("menuitem", { name: "Log out" }));

		expect(mocks.logout).toHaveBeenCalledTimes(1);
		for (const [url] of mocks.get.mock.calls) {
			expect(url).not.toMatch(/\/\/|\/$|undefined|null/);
		}
	});

	it("creates and opens a workspace from the dashboard", async () => {
		const user = userEvent.setup();
		renderApp();

		await user.click(
			await screen.findByRole("button", { name: "New workspace" }),
		);
		await submitNewWorkspace(user);

		await expectWorkspaceOpened(created.name);
		expect(mocks.patch).toHaveBeenCalledWith("/workspaces/ws-new/select");
		await waitFor(() =>
			expect(localStorage.getItem("user")).toContain(
				'"lastActiveWorkspaceId":"ws-new"',
			),
		);
	});

	it("creates and opens a workspace from the sidebar menu", async () => {
		const user = userEvent.setup();
		renderApp();

		await user.click(
			await screen.findByRole("button", { name: "nam@example.test" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "New workspace" }),
		);
		await submitNewWorkspace(user);

		await expectWorkspaceOpened(created.name);
		expect(mocks.patch).toHaveBeenCalledWith("/workspaces/ws-new/select");
	});

	it("restores a workspace from the trash", async () => {
		const user = userEvent.setup();
		trash = [trashed];
		renderApp();

		await user.click(await screen.findByRole("button", { name: "Restore" }));

		await expectWorkspaceOpened(trashed.name);
	});

	it("does not show the empty dashboard while workspaces load or fail to load", async () => {
		let fail!: (error: Error) => void;
		workspacesReply = () =>
			new Promise((_resolve, reject) => {
				fail = reject;
			});
		renderApp();

		await waitFor(() => expect(mocks.get).toHaveBeenCalled());
		expect(screen.getByLabelText("Loading workspace")).toBeInTheDocument();
		expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument();

		fail(new Error("offline"));

		expect(
			await screen.findByText("Unable to load workspace access."),
		).toBeInTheDocument();
		expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument();
	});
});
