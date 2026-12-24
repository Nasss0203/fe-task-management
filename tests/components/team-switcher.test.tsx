import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkspaceSubscription } from "@/entities/billing/model/billing.types";
import type {
	Workspace,
	WorkspaceMembershipType,
} from "@/entities/workspace/model/workspace.types";
import { SidebarProvider } from "@/widgets/workspace-sidebar/ui/sidebar";
import { TeamSwitcher } from "@/widgets/workspace-sidebar/ui/team-switcher";
import { useBillingDialog } from "@/features/workspace-billing";

const routerPush = vi.fn();
const logout = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: routerPush }),
}));

vi.mock("@/features/auth", () => ({ useLogout: () => logout }));

vi.mock("@/entities/billing/api/billing.api", () => ({
	getBillingPlans: vi.fn().mockResolvedValue({ items: [] }),
	createBillingCheckout: vi.fn(),
	navigateToBillingCheckout: vi.fn(),
}));

vi.mock("@/features/workspace-create", () => ({
	CreateWorkspaceDialog: ({ open }: { open: boolean }) =>
		open ? <div role='dialog' aria-label='Create workspace' /> : null,
}));

vi.mock("@/shared/hooks/use-mobile", () => ({
	useIsMobile: () => false,
}));

vi.mock("@/features/workspace-settings", () => ({
	SettingsDialog: () => null,
	useSettingsDialog: (
		selector: (state: { setOpen: (open: boolean) => void }) => unknown,
	) => selector({ setOpen: vi.fn() }),
}));

const workspace: Workspace = {
	id: "workspace-1",
	name: "Product Workspace",
	slug: "product-workspace",
	layoutMode: "default",
	createdAt: "2026-09-12T00:00:00.000Z",
	updatedAt: "2026-09-12T00:00:00.000Z",
	deletedAt: null,
	deletedBy: null,
	createdBy: "user-1",
};

function createSubscription(
	code: "FREE" | "PLUS",
	name: "Free" | "Plus",
): WorkspaceSubscription {
	const isFree = code === "FREE";

	return {
		subscriptionId: isFree ? null : "subscription-1",
		workspaceId: workspace.id,
		plan: {
			id: isFree ? "plan-free" : "plan-plus",
			code,
			name,
		},
		planPriceId: isFree ? null : "price-plus-monthly",
		provider: isFree ? null : "STRIPE",
		status: "ACTIVE",
		currentPeriodStart: null,
		currentPeriodEnd: null,
		cancelAtPeriodEnd: false,
		accessEndsAt: null,
	};
}

function renderTeamSwitcher(
	subscription?: WorkspaceSubscription,
	options: {
		workspaces?: Workspace[];
		membershipType?: WorkspaceMembershipType;
	} = {},
) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<SidebarProvider>
				<TeamSwitcher
					workspaces={options.workspaces ?? [workspace]}
					currentWorkspaceId={workspace.id}
					subscription={subscription}
					membershipType={options.membershipType}
					user={{ email: "owner@example.com" }}
				/>
			</SidebarProvider>
		</QueryClientProvider>,
	);
}

async function openWorkspaceMenu() {
	const user = userEvent.setup();
	await user.click(screen.getByRole("button", { name: /Product Workspace/i }));
}

describe("TeamSwitcher subscription presentation", () => {
	beforeEach(() => {
		routerPush.mockClear();
		logout.mutate.mockClear();
		useBillingDialog.setState({ open: false });
	});

	it("shows Free Plan and the Upgrade action for the FREE plan", async () => {
		renderTeamSwitcher(createSubscription("FREE", "Free"));

		await openWorkspaceMenu();

		expect(await screen.findByText("Free Plan")).toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: /Upgrade/i }),
		).toBeInTheDocument();
	});

	it("shows Plus Plan and hides the Upgrade action for the PLUS plan", async () => {
		renderTeamSwitcher(createSubscription("PLUS", "Plus"));

		await openWorkspaceMenu();

		expect(await screen.findByText("Plus Plan")).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: /Upgrade/i }),
		).not.toBeInTheDocument();
	});

	it("shows a single Upgrade item that opens the billing dialog", async () => {
		renderTeamSwitcher(createSubscription("FREE", "Free"));

		await openWorkspaceMenu();
		const items = await screen.findAllByRole("menuitem", { name: /Upgrade/i });
		expect(items).toHaveLength(1);

		await userEvent.click(items[0]);

		await waitFor(() => expect(useBillingDialog.getState().open).toBe(true));
		expect(routerPush).not.toHaveBeenCalledWith("/billing");
	});

	it("logs out from the account menu", async () => {
		renderTeamSwitcher(createSubscription("FREE", "Free"));

		await openWorkspaceMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: /Log out/i }),
		);

		expect(logout.mutate).toHaveBeenCalledTimes(1);
	});

	it("navigates to Creator Studio from the account menu", async () => {
		renderTeamSwitcher(createSubscription("PLUS", "Plus"));

		await openWorkspaceMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: /Creator Studio/i }),
		);

		expect(routerPush).toHaveBeenCalledWith("/creator");
	});
});

describe("TeamSwitcher guest workspaces", () => {
	const guestWorkspace: Workspace = {
		...workspace,
		id: "workspace-guest",
		name: "Shared Workspace",
		slug: "shared-workspace",
		membershipType: "GUEST",
	};

	it("labels guest workspaces in the list but not member workspaces", async () => {
		renderTeamSwitcher(undefined, {
			workspaces: [{ ...workspace, membershipType: "MEMBER" }, guestWorkspace],
			membershipType: "MEMBER",
		});

		await openWorkspaceMenu();

		const guestItem = await screen.findByRole("menuitem", {
			name: /Shared Workspace/i,
		});
		expect(guestItem).toHaveTextContent("Guest");
		expect(
			screen.getByRole("menuitem", { name: /Product Workspace/i }),
		).not.toHaveTextContent("Guest");
	});

	it("shows no label when the membership type is missing", async () => {
		renderTeamSwitcher(undefined, { workspaces: [workspace] });

		await openWorkspaceMenu();

		expect(
			await screen.findByRole("menuitem", { name: /Product Workspace/i }),
		).not.toHaveTextContent("Guest");
		expect(screen.getByText("Workspace")).toBeInTheDocument();
	});

	it("shows Guest under the current workspace and keeps personal Settings for a guest", async () => {
		renderTeamSwitcher(undefined, {
			workspaces: [{ ...workspace, membershipType: "GUEST" }],
			membershipType: "GUEST",
		});

		await openWorkspaceMenu();

		const items = await screen.findAllByText("Guest");
		expect(items).toHaveLength(2);
		expect(
			screen.getByRole("menuitem", { name: /Settings/i }),
		).toBeInTheDocument();
	});

	it("lets a guest open the create workspace dialog", async () => {
		renderTeamSwitcher(undefined, {
			workspaces: [{ ...workspace, membershipType: "GUEST" }],
			membershipType: "GUEST",
		});

		await openWorkspaceMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "New workspace" }),
		);

		expect(
			await screen.findByRole("dialog", { name: "Create workspace" }),
		).toBeInTheDocument();
	});
});

describe("TeamSwitcher plan labels", () => {
	const listed = (
		name: string,
		plan?: Workspace["plan"],
		membershipType: WorkspaceMembershipType = "MEMBER",
	): Workspace => ({ ...workspace, id: name, name, slug: name, plan, membershipType });
	const plan = (code: string, name: string) => ({ id: code, code, name });

	it("labels paid workspaces, one label per row, and leaves Free unlabelled", async () => {
		renderTeamSwitcher(undefined, {
			workspaces: [
				workspace,
				listed("Alpha", plan("PLUS", "Plus")),
				listed("Beta", plan("BUSINESS", "Business")),
				listed("Gamma", plan("FREE", "Free")),
				listed("Delta", plan("BUSINESS", "Business"), "GUEST"),
				listed("Epsilon"),
			],
		});

		await openWorkspaceMenu();
		await screen.findByRole("menu");

		const labelOf = (name: string) =>
			screen
				.getByRole("menuitem", { name: new RegExp(name) })
				.querySelector('[data-slot="badge"]')?.textContent;
		expect(labelOf("Alpha")).toBe("Plus");
		expect(labelOf("Beta")).toBe("Business");
		expect(labelOf("Gamma")).toBeUndefined();
		expect(labelOf("Delta")).toBe("Guest");
		expect(labelOf("Epsilon")).toBeUndefined();
	});
});

describe("TeamSwitcher without any workspace", () => {
	it("keeps the account actions under the email of the user", async () => {
		renderTeamSwitcher(undefined, { workspaces: [] });

		await userEvent.click(
			screen.getByRole("button", { name: "owner@example.com" }),
		);

		await screen.findByRole("menu");
		expect(
			screen.getAllByRole("menuitem").map((item) => item.textContent),
		).toEqual([
			"Settings",
			"New workspace",
			"Creator StudioManage your templates",
			"Log out",
		]);
	});
});
