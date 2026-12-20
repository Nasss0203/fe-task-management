import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BillingPlan } from "@/entities/billing/model/billing.types";
import { PlanLimitDialog, useFileSizeLimitGuard, usePlanLimitNotifier } from "@/features/workspace-billing";
import type { PlanLimitNotice } from "@/features/workspace-billing/lib/plan-limit";
import { useBillingDialog } from "@/features/workspace-billing/model/use-billing-dialog";
import { usePlanLimitDialog } from "@/features/workspace-billing/model/use-plan-limit-dialog";
import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";

const getBillingPlans = vi.hoisted(() => vi.fn());
const getWorkspaceEntitlements = vi.hoisted(() => vi.fn());
const getAccess = vi.hoisted(() => vi.fn());
const createWorkspaceLimitRequest = vi.hoisted(() => vi.fn());

vi.mock("@/entities/billing/api/billing.api", async (importOriginal) => ({
	...(await importOriginal<object>()),
	getBillingPlans,
	getWorkspaceEntitlements,
	createWorkspaceLimitRequest,
}));
vi.mock("@/entities/workspace/api/workspace.api", async (importOriginal) => {
	const original = await importOriginal<{ workspaceApi: object }>();
	return { ...original, workspaceApi: { ...original.workspaceApi, getAccess } };
});

const plan = (
	name: string,
	storageMb: number,
	teamspaces: number,
	publish: boolean,
	fileSizeMb: number,
): BillingPlan => ({
	id: name,
	code: name.toUpperCase(),
	name,
	description: "",
	prices: [],
	features: [
		{ id: `${name}-s`, featureId: "s", code: "MAX_STORAGE_MB", name: "Storage", description: "", valueType: "NUMBER", value: storageMb },
		{ id: `${name}-t`, featureId: "t", code: "MAX_TEAMSPACES", name: "Teamspaces", description: "", valueType: "NUMBER", value: teamspaces },
		{ id: `${name}-p`, featureId: "p", code: "PUBLIC_PAGE", name: "Public page", description: "", valueType: "BOOLEAN", value: publish },
		{ id: `${name}-f`, featureId: "f", code: "MAX_FILE_SIZE_MB", name: "Max file size", description: "", valueType: "NUMBER", value: fileSizeMb },
	],
});

const plans = [
	plan("Free", 500, 1, false, 100),
	plan("Plus", 10240, 10, true, 500),
	plan("Business", 102400, 50, true, 1024),
];

const limitError = (feature: string, limit: number | boolean) =>
	new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
		status: 403,
		statusText: "Forbidden",
		headers: {},
		config: { headers: new AxiosHeaders() },
		data: { code: "WORKSPACE_LIMIT_EXCEEDED", message: "Limit", details: { feature, limit, usage: limit } },
	});

const access = (canManage: boolean) => ({
	workspace_id: "ws-1",
	membership_type: "MEMBER",
	roles: canManage ? ["OWNER"] : ["MEMBER"],
	permissions: canManage ? ["workspace.read", "workspace.update"] : ["workspace.read"],
});

function renderNotifier(canManage: boolean) {
	getBillingPlans.mockResolvedValue({ items: plans });
	getAccess.mockResolvedValue(access(canManage));
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	return renderHook(() => usePlanLimitNotifier("ws-1"), { wrapper }).result;
}

async function shownNotice(): Promise<PlanLimitNotice> {
	await waitFor(() => expect(usePlanLimitDialog.getState().notice).not.toBeNull());
	return usePlanLimitDialog.getState().notice as PlanLimitNotice;
}

afterEach(() => {
	vi.clearAllMocks();
	usePlanLimitDialog.setState({ notice: null, workspaceId: null });
	useBillingDialog.setState({ open: false });
	useSettingsDialog.setState({ open: false });
});

describe("usePlanLimitNotifier", () => {
	it("suggests the closest higher plan to an owner who hits the teamspace limit", async () => {
		const notify = renderNotifier(true);

		expect(notify.current(limitError("MAX_TEAMSPACES", 1))).toBe(true);

		expect(await shownNotice()).toMatchObject({
			title: "Teamspace limit reached",
			description: "Your plan includes 1 teamspace. Upgrade to Plus to get up to 10 teamspaces.",
			action: "upgrade",
			actionLabel: "Upgrade to Plus",
		});
	});

	it("tells a member to ask an owner without an action", async () => {
		const notify = renderNotifier(false);

		notify.current(limitError("MAX_TEAMSPACES", 1));

		expect(await shownNotice()).toMatchObject({
			description:
				"Your plan includes 1 teamspace. Only workspace owners can change the plan. Ask an owner to upgrade to Plus to get up to 10 teamspaces.",
			action: null,
		});
	});

	it("offers Manage storage instead of Upgrade on the highest storage plan", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("MAX_STORAGE_MB", 102400));

		expect(await shownNotice()).toMatchObject({
			title: "Storage limit reached",
			action: "manage-storage",
			actionLabel: "Manage storage",
		});
	});

	it("lets an owner on the highest plan request more members", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("MAX_TEAMSPACES", 50));

		expect(await shownNotice()).toMatchObject({
			description:
				"Your plan includes 50 teamspaces. This is the highest limit available on any plan. You can request more for this workspace.",
			action: null,
			requestMore: { feature: "MAX_TEAMSPACES", currentLimit: 50 },
		});
		expect(usePlanLimitDialog.getState().workspaceId).toBe("ws-1");
	});

	it("does not offer Request more to a member or while a higher plan exists", async () => {
		const member = renderNotifier(false);
		member.current(limitError("MAX_TEAMSPACES", 50));
		expect((await shownNotice()).requestMore).toBeNull();

		usePlanLimitDialog.setState({ notice: null });
		const owner = renderNotifier(true);
		owner.current(limitError("MAX_TEAMSPACES", 10));
		expect((await shownNotice()).requestMore).toBeNull();
	});

	it("keeps Manage storage and adds Request more on the highest storage plan", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("MAX_STORAGE_MB", 102400));

		expect(await shownNotice()).toMatchObject({
			action: "manage-storage",
			requestMore: { feature: "MAX_STORAGE_MB", currentLimit: 102400 },
		});
	});

	it("does not offer Request more for the file size limit on the highest plan", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("MAX_FILE_SIZE_MB", 1024));

		const notice = await shownNotice();
		expect(notice.requestMore).toBeNull();
		expect(notice.description).not.toContain("request more");
	});

	it("explains publishing as a plan feature", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("PUBLIC_PAGE", false));

		expect(await shownNotice()).toMatchObject({
			title: "Publishing isn't included in your plan",
			description: "Upgrade to Plus to publish pages to the web.",
			actionLabel: "Upgrade to Plus",
		});
	});

	it("waits for access that has not loaded yet before choosing the owner wording", async () => {
		let resolveAccess: (value: ReturnType<typeof access>) => void = () => {};
		const notify = renderNotifier(true);
		getAccess.mockReset();
		getAccess.mockReturnValue(new Promise((resolve) => (resolveAccess = resolve)));

		notify.current(limitError("MAX_TEAMSPACES", 1));
		expect(usePlanLimitDialog.getState().notice).toBeNull();
		resolveAccess(access(true));

		expect((await shownNotice()).action).toBe("upgrade");
	});

	it("does not tell an owner to ask an owner when access cannot be loaded", async () => {
		const notify = renderNotifier(true);
		getAccess.mockReset();
		getAccess.mockRejectedValue(new Error("Network down"));

		notify.current(limitError("MAX_TEAMSPACES", 1));

		expect(await shownNotice()).toMatchObject({
			description: "Your plan includes 1 teamspace. Upgrade to Plus to get up to 10 teamspaces.",
			action: null,
		});
	});

	it("describes the single-file limit with the next plan's file size", async () => {
		const notify = renderNotifier(true);

		notify.current(limitError("MAX_FILE_SIZE_MB", 100));

		expect(await shownNotice()).toMatchObject({
			title: "File too large",
			description:
				"Your plan includes 100 MB per file. Upgrade to Plus to get up to 500 MB per file. For long videos, paste a YouTube link into the video block instead.",
			actionLabel: "Upgrade to Plus",
		});
	});

	it("ignores errors that are not plan limit errors", () => {
		const notify = renderNotifier(true);

		expect(notify.current(new Error("Network down"))).toBe(false);
		expect(notify.current(undefined)).toBe(false);
		expect(usePlanLimitDialog.getState().notice).toBeNull();
	});
});

describe("useFileSizeLimitGuard", () => {
	const MB = 1024 * 1024;

	const fileOfSize = (bytes: number) => {
		const file = new File([""], "clip.mp4", { type: "video/mp4" });
		Object.defineProperty(file, "size", { value: bytes });
		return file;
	};

	const entitlements = (features: Array<{ code: string; limit: number | boolean }>) => ({
		workspaceId: "ws-1",
		plan: { id: "free", code: "FREE", name: "Free" },
		periodStart: null,
		periodEnd: null,
		usagePeriod: { start: "", end: "" },
		features: features.map((feature) => ({ ...feature, name: feature.code, valueType: "NUMBER", usage: null })),
	});

	function renderGuard() {
		getBillingPlans.mockResolvedValue({ items: plans });
		getAccess.mockResolvedValue(access(true));
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		);
		return renderHook(() => useFileSizeLimitGuard("ws-1"), { wrapper }).result;
	}

	it("blocks a file larger than the plan limit and explains the limit", async () => {
		getWorkspaceEntitlements.mockResolvedValue(entitlements([{ code: "MAX_FILE_SIZE_MB", limit: 100 }]));
		const guard = renderGuard();

		await expect(guard.current(fileOfSize(150 * MB))).resolves.toBe(false);

		expect(await shownNotice()).toMatchObject({ title: "File too large" });
	});

	it("allows a file exactly at the plan limit", async () => {
		getWorkspaceEntitlements.mockResolvedValue(entitlements([{ code: "MAX_FILE_SIZE_MB", limit: 100 }]));
		const guard = renderGuard();

		await expect(guard.current(fileOfSize(100 * MB))).resolves.toBe(true);
		expect(usePlanLimitDialog.getState().notice).toBeNull();
	});

	it("leaves the decision to the server when the plan has no file size limit or entitlements fail", async () => {
		getWorkspaceEntitlements.mockResolvedValueOnce(entitlements([{ code: "MAX_STORAGE_MB", limit: 500 }]));
		const guard = renderGuard();
		await expect(guard.current(fileOfSize(900 * MB))).resolves.toBe(true);

		getWorkspaceEntitlements.mockRejectedValueOnce(new Error("Network down"));
		const failingGuard = renderGuard();
		await expect(failingGuard.current(fileOfSize(900 * MB))).resolves.toBe(true);
		expect(usePlanLimitDialog.getState().notice).toBeNull();
	});
});

describe("PlanLimitDialog", () => {
	const notice = (overrides: Partial<PlanLimitNotice>): PlanLimitNotice => ({
		title: "Teamspace limit reached",
		description: "Your plan includes 1 teamspace.",
		action: "upgrade",
		actionLabel: "Upgrade to Plus",
		requestMore: null,
		...overrides,
	});

	const renderWithClient = () =>
		render(
			<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
				<PlanLimitDialog />
			</QueryClientProvider>,
		);

	const highestPlanNotice = () =>
		notice({
			title: "Member limit reached",
			action: null,
			actionLabel: null,
			requestMore: { feature: "MAX_MEMBERS", currentLimit: 25 },
		});

	it("offers 1.5x, 2x and 3x of the current limit with 2x picked, and needs a reason", async () => {
		const user = userEvent.setup();
		usePlanLimitDialog.setState({ notice: highestPlanNotice(), workspaceId: "ws-1" });
		renderWithClient();

		await user.click(screen.getByRole("button", { name: "Request more" }));

		expect(screen.getByRole("button", { name: "38" })).toHaveAttribute("aria-pressed", "false");
		expect(screen.getByRole("button", { name: "50" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "75" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Send request" })).toBeDisabled();
	});

	it("sends the picked amount and reason, then closes", async () => {
		const user = userEvent.setup();
		createWorkspaceLimitRequest.mockResolvedValue({ id: "request-1", status: "PENDING" });
		usePlanLimitDialog.setState({ notice: highestPlanNotice(), workspaceId: "ws-1" });
		renderWithClient();

		await user.click(screen.getByRole("button", { name: "Request more" }));
		await user.click(screen.getByRole("button", { name: "75" }));
		await user.click(screen.getByRole("button", { name: "Our team is growing" }));
		await user.click(screen.getByRole("button", { name: "Send request" }));

		await waitFor(() => expect(usePlanLimitDialog.getState().notice).toBeNull());
		expect(createWorkspaceLimitRequest).toHaveBeenCalledWith("ws-1", {
			featureCode: "MAX_MEMBERS",
			requestedAmount: 75,
			reason: "Our team is growing",
		});
	});

	it("sends a custom amount and a typed reason for Other", async () => {
		const user = userEvent.setup();
		createWorkspaceLimitRequest.mockResolvedValue({ id: "request-1", status: "PENDING" });
		usePlanLimitDialog.setState({ notice: highestPlanNotice(), workspaceId: "ws-1" });
		renderWithClient();

		await user.click(screen.getByRole("button", { name: "Request more" }));
		await user.click(screen.getByRole("button", { name: "Custom" }));
		const amount = screen.getByLabelText("Custom amount");
		await user.clear(amount);
		await user.type(amount, "40");
		await user.click(screen.getByRole("button", { name: "Other" }));
		expect(screen.getByRole("button", { name: "Send request" })).toBeDisabled();
		await user.type(screen.getByLabelText("Your reason"), "  Hiring next month ");
		await user.click(screen.getByRole("button", { name: "Send request" }));

		await waitFor(() => expect(usePlanLimitDialog.getState().notice).toBeNull());
		expect(createWorkspaceLimitRequest).toHaveBeenCalledWith("ws-1", {
			featureCode: "MAX_MEMBERS",
			requestedAmount: 40,
			reason: "Hiring next month",
		});
	});

	it("says a request is already pending on 409 and keeps the form open", async () => {
		const user = userEvent.setup();
		createWorkspaceLimitRequest.mockRejectedValue(
			new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
				status: 409,
				statusText: "Conflict",
				headers: {},
				config: { headers: new AxiosHeaders() },
				data: { message: "pending" },
			}),
		);
		usePlanLimitDialog.setState({ notice: highestPlanNotice(), workspaceId: "ws-1" });
		renderWithClient();

		await user.click(screen.getByRole("button", { name: "Request more" }));
		await user.click(screen.getByRole("button", { name: "Our team is growing" }));
		await user.click(screen.getByRole("button", { name: "Send request" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"A request for this limit is already pending review.",
		);
		expect(usePlanLimitDialog.getState().notice).not.toBeNull();
	});

	it("does not send a custom amount that is not above the current limit", async () => {
		const user = userEvent.setup();
		usePlanLimitDialog.setState({ notice: highestPlanNotice(), workspaceId: "ws-1" });
		renderWithClient();

		await user.click(screen.getByRole("button", { name: "Request more" }));
		await user.click(screen.getByRole("button", { name: "Custom" }));
		const amount = screen.getByLabelText("Custom amount");
		await user.clear(amount);
		await user.type(amount, "25");
		await user.click(screen.getByRole("button", { name: "Our team is growing" }));

		expect(screen.getByRole("button", { name: "Send request" })).toBeDisabled();
	});

	it("closes and opens the billing dialog on Upgrade", async () => {
		const user = userEvent.setup();
		usePlanLimitDialog.setState({ notice: notice({}) });
		render(<PlanLimitDialog />);

		await user.click(screen.getByRole("button", { name: "Upgrade to Plus" }));

		expect(usePlanLimitDialog.getState().notice).toBeNull();
		expect(useBillingDialog.getState().open).toBe(true);
	});

	it("opens Settings at Storage on Manage storage", async () => {
		const user = userEvent.setup();
		usePlanLimitDialog.setState({
			notice: notice({ action: "manage-storage", actionLabel: "Manage storage" }),
		});
		render(<PlanLimitDialog />);

		await user.click(screen.getByRole("button", { name: "Manage storage" }));

		expect(useSettingsDialog.getState()).toMatchObject({ open: true, section: "storage" });
		expect(useBillingDialog.getState().open).toBe(false);
	});

	it("shows only Got it when there is nothing the viewer can do", async () => {
		const user = userEvent.setup();
		usePlanLimitDialog.setState({ notice: notice({ action: null, actionLabel: null }) });
		render(<PlanLimitDialog />);

		expect(screen.queryByRole("button", { name: /Upgrade/ })).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Got it" }));

		expect(usePlanLimitDialog.getState().notice).toBeNull();
	});
});
