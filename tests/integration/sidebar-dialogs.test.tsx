import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkspaceMembershipType } from "@/entities/workspace/model/workspace.types";
import { setStoredUser } from "@/features/auth/lib/auth-storage";
import { PlanLimitDialog, useBillingDialog } from "@/features/workspace-billing";
import { usePlanLimitDialog } from "@/features/workspace-billing/model/use-plan-limit-dialog";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import { AppSidebar } from "@/widgets/workspace-sidebar/ui/app-sidebar";
import {
	SidebarProvider,
	SidebarTrigger,
} from "@/widgets/workspace-sidebar/ui/sidebar";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({
	get: vi.fn(),
	patch: vi.fn(),
	push: vi.fn(),
	prefetch: vi.fn(),
}));

vi.mock("@/shared/api/api-client", () => ({
	default: mocks,
	refreshAccessToken: vi.fn(),
}));
vi.mock("next/navigation", () => ({
	usePathname: () => "/dashboard",
	useRouter: () => ({ push: mocks.push, prefetch: mocks.prefetch }),
	useSearchParams: () => new URLSearchParams(),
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

const workspace = {
	id: "A",
	name: "Workspace A",
	slug: "a",
	layoutMode: "DEFAULT",
	createdAt: "2026-01-01",
	updatedAt: "2026-01-01",
	deletedAt: null,
	deletedBy: null,
	createdBy: "user-1",
};
const originalWidth = window.innerWidth;

let responses: Map<string, unknown>;

function setAccess(membership: WorkspaceMembershipType) {
	responses.set("/workspaces/A/access", {
		user_id: "user-1",
		workspace_id: "A",
		membership_type: membership,
		roles: [],
		permissions: [],
	});
}

function renderAt(width: number, url = "/dashboard") {
	window.innerWidth = width;
	window.history.replaceState(null, "", url);
	return renderWithClient(
		<SidebarProvider>
			<AppSidebar />
			<SidebarTrigger />
			<PlanLimitDialog />
		</SidebarProvider>,
	);
}

const billingDialogs = () =>
	screen.queryAllByRole("dialog", { name: "Upgrade your plan" });
const sidebarSheet = () => document.querySelector("[data-mobile='true']");
const waitForAccess = () =>
	waitFor(() =>
		expect(mocks.get.mock.calls.map(([url]) => url)).toContain("/page/workspace/A"),
	);

beforeEach(() => {
	vi.clearAllMocks();
	localStorage.clear();
	setStoredUser({
		id: "user-1",
		email: "nam@example.test",
		lastActiveWorkspaceId: "A",
	});
	useBillingDialog.setState({ open: false });
	useSettingsDialog.setState({ open: false, section: "profile" });
	usePlanLimitDialog.setState({ notice: null, workspaceId: null });
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		})),
	);
	responses = new Map<string, unknown>([
		["/workspaces", [workspace]],
		["/page-shares/shared-with-me", []],
		["/page/workspace/A", []],
		["/page/workspace/A/databases", []],
		["/teamspaces", []],
		["/page/favorites", []],
		["/teamspaces/invitations/me", []],
		["/notifications/unread-count", { count: 0 }],
		["/billing/plans", { items: [] }],
		[
			"/billing/workspaces/A/subscription",
			{
				subscriptionId: null,
				workspaceId: "A",
				plan: { id: "plan-free", code: "FREE", name: "Free" },
				planPriceId: null,
				provider: null,
				status: "ACTIVE",
				currentPeriodStart: null,
				currentPeriodEnd: null,
				cancelAtPeriodEnd: false,
				accessEndsAt: null,
			},
		],
	]);
	setAccess("MEMBER");
	mocks.get.mockImplementation(async (url: string) => {
		if (!responses.has(url)) throw new Error(`Unexpected GET ${url}`);
		return { data: { data: responses.get(url) } };
	});
});

afterEach(() => {
	window.innerWidth = originalWidth;
	window.history.replaceState(null, "", "/");
	vi.unstubAllGlobals();
});

describe("dialogs opened while the sidebar is closed", () => {
	it.each([375, 1280])(
		"opens one billing dialog from ?upgrade=1 at %ipx and keeps other params",
		async (width) => {
			renderAt(width, "/dashboard?upgrade=1&x=2");

			await waitFor(() => expect(billingDialogs()).toHaveLength(1));
			expect(window.location.search).toBe("?x=2");
			expect(sidebarSheet()).toBeNull();
		},
	);

	it("opens the billing dialog for a guest too", async () => {
		setAccess("GUEST");
		renderAt(375, "/dashboard?upgrade=1");

		await waitFor(() => expect(billingDialogs()).toHaveLength(1));
	});

	it("opens no billing dialog without a workspace", async () => {
		const user = userEvent.setup();
		responses.set("/workspaces", []);
		renderAt(375, "/dashboard?upgrade=1");

		await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
		await screen.findByRole("button", { name: "nam@example.test" });
		expect(billingDialogs()).toHaveLength(0);
	});

	it("opens the billing dialog from the plan limit dialog on mobile", async () => {
		const user = userEvent.setup();
		renderAt(375);
		await waitForAccess();
		act(() =>
			usePlanLimitDialog.setState({
				notice: {
					title: "Limit reached",
					description: "",
					action: "upgrade",
					actionLabel: "Upgrade now",
					requestMore: null,
				},
				workspaceId: "A",
			}),
		);

		await user.click(await screen.findByRole("button", { name: "Upgrade now" }));

		await waitFor(() => expect(billingDialogs()).toHaveLength(1));
		expect(sidebarSheet()).toBeNull();
	});

	it("opens the storage settings from the plan limit dialog on mobile", async () => {
		const user = userEvent.setup();
		renderAt(375);
		await waitForAccess();
		act(() =>
			usePlanLimitDialog.setState({
				notice: {
					title: "Storage is full",
					description: "",
					action: "manage-storage",
					actionLabel: "Manage storage",
					requestMore: null,
				},
				workspaceId: "A",
			}),
		);

		await user.click(
			await screen.findByRole("button", { name: "Manage storage" }),
		);

		const settings = await screen.findByRole("dialog", { name: "Settings" });
		expect(
			within(settings).getByRole("heading", { name: "Storage" }),
		).toBeInTheDocument();
		expect(sidebarSheet()).toBeNull();
	});

	it("opens the connections settings after returning from Slack on mobile", async () => {
		renderAt(375, "/dashboard?slack=connected");

		expect(
			await screen.findByRole("dialog", { name: "Settings" }),
		).toBeInTheDocument();
		expect(useSettingsDialog.getState().section).toBe("connections");
		expect(window.location.search).toBe("");
	});
});

describe("dialogs opened from the mobile sidebar", () => {
	it.each([
		["Upgrade", "Upgrade your plan"],
		["Settings", "Settings"],
	])(
		"opens %s above the sidebar and leaves it usable after closing",
		async (item, dialogName) => {
			const user = userEvent.setup();
			renderAt(375);
			await waitForAccess();
			await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
			await user.click(await screen.findByRole("button", { name: /Workspace A/ }));
			await user.click(await screen.findByRole("menuitem", { name: item }));

			const dialog = await screen.findByRole("dialog", { name: dialogName });
			await user.click(within(dialog).getByRole("button", { name: /close/i }));

			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: dialogName }),
				).not.toBeInTheDocument(),
			);
			expect(sidebarSheet()).toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: /Workspace A/ }));
			expect(await screen.findByRole("menu")).toBeInTheDocument();
		},
	);

	it("does not reopen a closed billing dialog when the sidebar opens", async () => {
		const user = userEvent.setup();
		renderAt(375, "/dashboard?upgrade=1");
		await waitFor(() => expect(billingDialogs()).toHaveLength(1));
		await user.keyboard("{Escape}");
		await waitFor(() => expect(billingDialogs()).toHaveLength(0));

		await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
		await screen.findByRole("button", { name: /Workspace A/ });

		expect(billingDialogs()).toHaveLength(0);
	});
});
