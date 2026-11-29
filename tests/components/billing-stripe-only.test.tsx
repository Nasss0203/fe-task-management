import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import vi_ from "../../messages/vi.json";
import { PricingPageContent } from "@/app/(landing)/pricing/ui/pricing-page-content";
import { navigateToBillingCheckout } from "@/entities/billing/api/billing.api";
import { getYearlySavings } from "@/entities/billing/lib/plan-display";
import type {
	BillingCheckout,
	BillingInterval,
	BillingPrice,
} from "@/entities/billing/model/billing.types";
import { BillingDialog, useBillingDialog } from "@/features/workspace-billing";

import { renderWithIntl } from "../utils/render-with-intl";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: api }));
vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: undefined, isBootstrapped: true }),
}));

const price = (provider: string | undefined, amount: number, billingInterval = "MONTHLY") => ({
	id: `${provider}-${amount}`,
	billingInterval,
	currency: "VND",
	amount,
	...(provider && { provider }),
});

function mockPlans(prices: ReturnType<typeof price>[]) {
	api.get.mockResolvedValue({
		data: {
			data: {
				items: [
					{
						id: "plus",
						code: "PLUS",
						name: "Plus from API",
						description: "For teams",
						features: [],
						prices,
					},
				],
			},
		},
	});
}

function renderBilling(view: "dialog" | "pricing") {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	renderWithIntl(
		<QueryClientProvider client={client}>
			{view === "dialog" ? (
				<BillingDialog workspaceId='ws-1' workspaceName='Marketing' />
			) : (
				<PricingPageContent />
			)}
		</QueryClientProvider>,
		{ locale: "vi" },
	);
	if (view === "dialog") act(() => useBillingDialog.getState().setOpen(true));
}

beforeEach(() => {
	api.get.mockReset();
	useBillingDialog.setState({ open: false });
});

describe("prices from a server that still returns SEPAY", () => {
	it.each(["dialog", "pricing"] as const)("shows only the Stripe price in the %s", async (view) => {
		mockPlans([price("SEPAY", 50000), price("STRIPE", 99000)]);
		renderBilling(view);

		await screen.findByRole("heading", { name: "Plus from API" });
		expect(screen.getAllByText(/99\.000/).length).toBeGreaterThan(0);
		expect(screen.queryByText(/50\.000/)).not.toBeInTheDocument();
		expect(document.body).not.toHaveTextContent(/sepay|stripe test/i);
	});

	it("shows one payment button for the Stripe price", async () => {
		mockPlans([price("SEPAY", 50000), price("STRIPE", 99000)]);
		renderBilling("dialog");
		const plus = await screen.findByRole("region", { name: "Plus from API" });
		expect(within(plus).getAllByRole("button").map((button) => button.textContent)).toEqual([
			"Thẻ Visa/MastercardStripe",
		]);
	});

	it.each(["dialog", "pricing"] as const)("does not crash in the %s without a Stripe price", async (view) => {
		mockPlans([price("SEPAY", 50000)]);
		renderBilling(view);

		await screen.findByRole("heading", { name: "Plus from API" });
		expect(screen.queryByText(/50\.000/)).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Visa/ })).not.toBeInTheDocument();
	});
});

describe("prices that are not tied to a payment provider", () => {
	it.each(["dialog", "pricing"] as const)("shows one price per period in the %s", async (view) => {
		const user = userEvent.setup();
		mockPlans([price(undefined, 99000), price(undefined, 990000, "YEARLY")]);
		renderBilling(view);

		await screen.findByRole("heading", { name: "Plus from API" });
		expect(screen.getAllByText(/99\.000/)).toHaveLength(1);
		expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /năm$/i }));
		expect(screen.getAllByText(/990\.000/)).toHaveLength(1);
		expect(screen.getByText(/Tiết kiệm 198\.000.*mỗi năm/)).toBeInTheDocument();
		expect(screen.queryAllByRole("button", { name: /Visa/ })).toHaveLength(
			view === "dialog" ? 1 : 0,
		);
	});
});

describe("getYearlySavings", () => {
	const item = (billingInterval: BillingInterval, amount: number, currency = "VND") => ({
		id: `${billingInterval}-${currency}`,
		billingInterval,
		currency,
		amount,
	});
	const savings = (...prices: BillingPrice[]) =>
		getYearlySavings(
			{ id: "plus", code: "PLUS", name: "Plus", description: "", features: [], prices },
			prices.at(-1),
		);

	it.each([
		["with a 16.67% discount", [item("MONTHLY", 99000), item("YEARLY", 990000)], 198000],
		["without a discount", [item("MONTHLY", 99000), item("YEARLY", 1188000)], 0],
		["when paying yearly costs more", [item("MONTHLY", 99000), item("YEARLY", 1200000)], 0],
		["without a monthly price", [item("YEARLY", 990000)], 0],
		["with a monthly price in another currency", [item("MONTHLY", 99000, "USD"), item("YEARLY", 990000)], 0],
		["for the monthly price", [item("YEARLY", 990000), item("MONTHLY", 99000)], 0],
		["without any price", [], 0],
	])("returns the amount saved %s", (_name, prices, expected) => {
		expect(savings(...prices)).toBe(expected);
	});
});

describe("navigateToBillingCheckout", () => {
	const checkout = {
		provider: "STRIPE",
		checkoutMethod: "GET",
		checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1",
		checkoutFields: {},
	};

	it("opens a Stripe checkout page", () => {
		const assign = vi.fn();
		vi.stubGlobal("location", { ...window.location, assign });
		navigateToBillingCheckout(checkout as BillingCheckout);
		expect(assign).toHaveBeenCalledWith(checkout.checkoutUrl);
		vi.unstubAllGlobals();
	});

	it.each([
		["SEPAY", { provider: "SEPAY" }],
		["a form POST", { checkoutMethod: "POST" }],
		["the old SePay page", { checkoutUrl: "https://pay-sandbox.sepay.vn/v1/checkout" }],
		["another host", { checkoutUrl: "https://checkout.stripe.com.example.com/" }],
		["plain HTTP", { checkoutUrl: "http://checkout.stripe.com/" }],
		["a URL with a user", { checkoutUrl: "https://user@checkout.stripe.com/" }],
		["a URL with a password", { checkoutUrl: "https://:secret@checkout.stripe.com/" }],
		["a URL with a port", { checkoutUrl: "https://checkout.stripe.com:8443/" }],
	])("rejects %s", (_name, change) => {
		const assign = vi.fn();
		vi.stubGlobal("location", { ...window.location, assign });
		expect(() =>
			navigateToBillingCheckout({ ...checkout, ...change } as unknown as BillingCheckout),
		).toThrow("Invalid checkout URL.");
		expect(assign).not.toHaveBeenCalled();
		vi.unstubAllGlobals();
	});
});

describe("messages", () => {
	it.each([
		["en", en],
		["vi", vi_],
	])("has no SePay or test wording for payments in %s", (_locale, messages) => {
		expect(JSON.stringify(messages)).not.toMatch(/sepay|stripe test/i);
		expect(JSON.stringify(messages.billing)).not.toMatch(
			/test environment|môi trường thử nghiệm|thẻ test|test cards/i,
		);
	});
});
