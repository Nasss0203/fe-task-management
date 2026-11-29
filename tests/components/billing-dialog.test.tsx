import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
	BillingPlansResponse,
	WorkspaceSubscription,
} from "@/entities/billing/model/billing.types";
import { BillingDialog, useBillingDialog } from "@/features/workspace-billing";

import { renderWithIntl } from "../utils/render-with-intl";

const billingApi = vi.hoisted(() => ({
	getBillingPlans: vi.fn(),
	getCheckoutQuote: vi.fn(),
	createBillingCheckout: vi.fn(),
	navigateToBillingCheckout: vi.fn(),
}));
vi.mock("@/entities/billing/api/billing.api", () => billingApi);
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const plans: BillingPlansResponse = {
	items: [
		{
			id: "plan-free",
			code: "FREE",
			name: "Free",
			description: "Starter",
			features: [],
			prices: [],
		},
		{
			id: "plan-plus",
			code: "PLUS",
			name: "Plus",
			description: "Growing teams",
			features: [
				{
					id: "f1",
					featureId: "f1",
					code: "MAX_MEMBERS",
					name: "Members",
					description: "",
					valueType: "NUMBER",
					value: 25,
				},
				{
					id: "f2",
					featureId: "f2",
					code: "MAX_STORAGE_MB",
					name: "Storage",
					description: "",
					valueType: "NUMBER",
					value: 10240,
				},
				{
					id: "f3",
					featureId: "f3",
					code: "AI_REQUESTS_MONTHLY",
					name: "AI requests per month",
					description: "",
					valueType: "NUMBER",
					value: 500,
				},
			],
			prices: [
				{ id: "plus-m-sepay", billingInterval: "MONTHLY", currency: "VND", amount: 99000, provider: "SEPAY" },
				{ id: "plus-y-stripe", billingInterval: "YEARLY", currency: "VND", amount: 990000, provider: "STRIPE" },
			],
		},
	],
};

const freeSubscription: WorkspaceSubscription = {
	subscriptionId: null,
	workspaceId: "ws-1",
	plan: { id: "plan-free", code: "FREE", name: "Free" },
	planPriceId: null,
	provider: null,
	status: "ACTIVE",
	currentPeriodStart: null,
	currentPeriodEnd: null,
	cancelAtPeriodEnd: false,
	accessEndsAt: null,
};

const plusSubscription = (
	overrides: Partial<WorkspaceSubscription> = {},
): WorkspaceSubscription => ({
	subscriptionId: "sub-1",
	workspaceId: "ws-1",
	plan: { id: "plan-plus", code: "PLUS", name: "Plus" },
	planPriceId: "plus-m-sepay",
	provider: "SEPAY",
	status: "ACTIVE",
	currentPeriodStart: "2099-11-19T07:04:22.000Z",
	currentPeriodEnd: "2099-12-19T07:04:22.000Z",
	cancelAtPeriodEnd: false,
	accessEndsAt: "2099-12-22T07:04:22.000Z",
	...overrides,
});

const businessPlan = {
	id: "plan-business",
	code: "BUSINESS",
	name: "Business",
	description: "Large teams",
	features: [],
	prices: [
		{ id: "business-m-sepay", billingInterval: "MONTHLY" as const, currency: "VND", amount: 249000, provider: "SEPAY" as const },
	],
};

function renderDialog(
	subscription: WorkspaceSubscription = freeSubscription,
	locale: "en" | "vi" = "vi",
) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return renderWithIntl(
		<QueryClientProvider client={client}>
			<BillingDialog
				workspaceId='ws-1'
				workspaceName='Marketing'
				subscription={subscription}
			/>
		</QueryClientProvider>,
		{ locale },
	);
}

beforeEach(() => {
	billingApi.getBillingPlans.mockResolvedValue(plans);
	billingApi.createBillingCheckout.mockResolvedValue({ checkoutUrl: "https://pay" });
	useBillingDialog.setState({ open: false });
});
afterEach(() => vi.clearAllMocks());

describe("BillingDialog", () => {
	it("loads plans only once opened and shows them in the dialog", async () => {
		renderDialog();
		expect(billingApi.getBillingPlans).not.toHaveBeenCalled();

		act(() => useBillingDialog.getState().setOpen(true));

		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByText(/Marketing/)).toBeInTheDocument();
		const free = await within(dialog).findByRole("region", { name: "Free" });
		expect(within(free).getByText("Gói hiện tại")).toBeInTheDocument();
		expect(within(dialog).getByText("Tối đa 25 thành viên")).toBeInTheDocument();
	});

	it("shows plans, prices and payment methods in English", async () => {
		renderDialog(freeSubscription, "en");
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		expect(within(plus).getByText("Up to 25 members")).toBeInTheDocument();
		expect(within(plus).getByText("₫99,000")).toBeInTheDocument();
		expect(within(plus).getByText("/ month")).toBeInTheDocument();
		expect(
			within(plus).getByRole("button", { name: /QR bank transfer/ }),
		).toBeInTheDocument();
	});

	it("shows storage in GB and hides the AI request quota", async () => {
		renderDialog();
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		expect(within(plus).getByText("10 GB lưu trữ")).toBeInTheDocument();
		expect(within(plus).queryByText(/MB lưu trữ/)).not.toBeInTheDocument();
		expect(within(plus).queryByText(/AI requests/)).not.toBeInTheDocument();
	});

	it("shows the price once and lists SePay before Stripe", async () => {
		const plus = plans.items[1];
		billingApi.getBillingPlans.mockResolvedValue({
			items: [
				{
					...plus,
					prices: [
						{ id: "plus-m-stripe", billingInterval: "MONTHLY", currency: "VND", amount: 99000, provider: "STRIPE" },
						{ id: "plus-m-sepay", billingInterval: "MONTHLY", currency: "VND", amount: 99000, provider: "SEPAY" },
					],
				},
			],
		});
		renderDialog();
		act(() => useBillingDialog.getState().setOpen(true));

		const region = await screen.findByRole("region", { name: "Plus" });
		const methods = await within(region).findAllByRole("button");
		expect(methods.map((button) => button.textContent)).toEqual([
			"Chuyển khoản QRSePay",
			"Thẻ Visa/MastercardStripe test",
		]);
		expect(within(region).getAllByText(/99\.000/)).toHaveLength(1);
		expect(within(region).getByText("/ tháng")).toBeInTheDocument();
	});

	it("checks out the chosen price for this workspace from inside the dialog", async () => {
		const user = userEvent.setup();
		renderDialog();
		act(() => useBillingDialog.getState().setOpen(true));
		const dialog = await screen.findByRole("dialog");

		await user.click(await within(dialog).findByRole("button", { name: /SePay/ }));

		await waitFor(() =>
			expect(billingApi.createBillingCheckout).toHaveBeenCalledWith({
				workspaceId: "ws-1",
				planPriceId: "plus-m-sepay",
			}),
		);
		expect(billingApi.navigateToBillingCheckout).toHaveBeenCalledWith({
			checkoutUrl: "https://pay",
		});
	});

	it("switches the billing interval", async () => {
		const user = userEvent.setup();
		renderDialog();
		act(() => useBillingDialog.getState().setOpen(true));
		const dialog = await screen.findByRole("dialog");

		await within(dialog).findByRole("button", { name: /SePay/ });
		await user.click(within(dialog).getByRole("button", { name: "Theo năm" }));

		expect(within(dialog).getByRole("button", { name: /Stripe test/ })).toBeInTheDocument();
		expect(within(dialog).queryByRole("button", { name: /SePay/ })).not.toBeInTheDocument();
	});

	it("tells the owner that paying the current plan adds one more period", async () => {
		const user = userEvent.setup();
		renderDialog(plusSubscription());
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		expect(
			within(plus).getByText(/Thanh toán gói hiện tại sẽ cộng thêm một kỳ/),
		).toHaveTextContent("Kỳ mới kết thúc ngày 19/01/2100.");
		expect(
			within(screen.getByRole("region", { name: "Free" })).queryByText(/cộng thêm một kỳ/),
		).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Theo năm" }));
		expect(within(plus).getByText(/Kỳ mới kết thúc ngày 19\/12\/2100\./)).toBeInTheDocument();
	});

	it("keeps the period end within shorter months", async () => {
		renderDialog(
			plusSubscription({
				currentPeriodEnd: "2099-01-31T05:00:00.000Z",
				accessEndsAt: "2099-02-03T05:00:00.000Z",
			}),
		);
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		expect(within(plus).getByText(/Kỳ mới kết thúc ngày 28\/02\/2099\./)).toBeInTheDocument();
	});

	it("shows no renewal note once paid access has ended", async () => {
		renderDialog(
			plusSubscription({
				currentPeriodEnd: "2000-01-01T00:00:00.000Z",
				accessEndsAt: "2000-01-04T00:00:00.000Z",
			}),
		);
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		await within(plus).findByRole("button", { name: /SePay/ });
		expect(within(plus).queryByText(/cộng thêm một kỳ/)).not.toBeInTheDocument();
	});

	it("shows the credit for the days left when moving to a higher plan", async () => {
		billingApi.getBillingPlans.mockResolvedValue({
			items: [...plans.items, businessPlan],
		});
		billingApi.getCheckoutQuote.mockResolvedValue({
			planPriceId: "business-m-sepay",
			listAmount: 249000,
			creditAmount: 85800,
			amount: 163200,
			currency: "VND",
			blocked: null,
		});
		renderDialog(plusSubscription());
		act(() => useBillingDialog.getState().setOpen(true));

		const business = await screen.findByRole("region", { name: "Business" });
		expect(
			await within(business).findByText(/Trừ 85\.800.*từ số ngày còn lại/),
		).toHaveTextContent(/Còn 163\.200/);
		expect(within(business).getByText(/249\.000/)).toHaveClass("line-through");
		expect(billingApi.getCheckoutQuote).toHaveBeenCalledTimes(1);
		expect(billingApi.getCheckoutQuote).toHaveBeenCalledWith(
			"ws-1",
			"business-m-sepay",
			expect.anything(),
		);
		expect(within(business).getByRole("button", { name: /SePay/ })).toBeEnabled();
	});

	it("locks a lower plan until the current period ends", async () => {
		billingApi.getBillingPlans.mockResolvedValue({
			items: [...plans.items, businessPlan],
		});
		billingApi.getCheckoutQuote.mockResolvedValue({
			planPriceId: "plus-m-sepay",
			listAmount: 99000,
			creditAmount: 0,
			amount: 99000,
			currency: "VND",
			blocked: {
				code: "PLAN_DOWNGRADE_NOT_ALLOWED",
				availableFrom: "2099-12-19T07:04:22.000Z",
			},
		});
		renderDialog(
			plusSubscription({
				plan: { id: "plan-business", code: "BUSINESS", name: "Business" },
				planPriceId: "business-m-sepay",
			}),
		);
		act(() => useBillingDialog.getState().setOpen(true));

		const plus = await screen.findByRole("region", { name: "Plus" });
		expect(
			await within(plus).findByText(/gói thấp hơn được sau ngày 19\/12\/2099/),
		).toBeInTheDocument();
		expect(within(plus).getByRole("button", { name: /SePay/ })).toBeDisabled();
	});

	it("asks for no quote while the workspace is on Free", async () => {
		renderDialog();
		act(() => useBillingDialog.getState().setOpen(true));

		await screen.findByRole("button", { name: /SePay/ });
		expect(billingApi.getCheckoutQuote).not.toHaveBeenCalled();
	});

	it("opens from ?upgrade=1 and removes the param", async () => {
		window.history.replaceState(null, "", "/dashboard?upgrade=1&x=2");

		renderDialog();

		expect(await screen.findByRole("dialog")).toBeInTheDocument();
		expect(window.location.search).toBe("?x=2");
		window.history.replaceState(null, "", "/");
	});
});
