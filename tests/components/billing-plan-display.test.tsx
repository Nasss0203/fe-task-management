import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";
import { PricingPageContent } from "@/app/(landing)/pricing/ui/pricing-page-content";
import {
	DEFAULT_PLAN_DESCRIPTIONS,
	getPlanDescription,
	sortPlanFeatures,
} from "@/entities/billing/lib/plan-display";
import type {
	BillingFeature,
	BillingPlan,
	WorkspaceSubscription,
} from "@/entities/billing/model/billing.types";
import { BillingDialog, useBillingDialog } from "@/features/workspace-billing";
import type { Locale } from "@/i18n/config";
import { renderWithIntl } from "../utils/render-with-intl";

const billingApi = vi.hoisted(() => ({
	getBillingPlans: vi.fn(),
	getCheckoutQuote: vi.fn(),
	createBillingCheckout: vi.fn(),
	navigateToBillingCheckout: vi.fn(),
}));
vi.mock("@/entities/billing/api/billing.api", async (importOriginal) => ({
	...(await importOriginal<object>()),
	...billingApi,
}));
vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: undefined, isBootstrapped: true }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const messages = { en, vi: viMessages };

const translate = (code: string) => `translated ${code}`;

function feature(code: string, value: number | boolean, name = code): BillingFeature {
	return {
		id: code,
		featureId: code,
		code,
		name,
		description: "",
		valueType: typeof value === "boolean" ? "BOOLEAN" : "NUMBER",
		value,
	};
}

const unorderedFeatures = (publicPage: boolean) => [
	feature("CUSTOM_B", 2, "Custom B"),
	feature("MAX_FILE_SIZE_MB", 200),
	feature("PUBLIC_PAGE", publicPage),
	feature("MAX_STORAGE_MB", 2048),
	feature("CUSTOM_A", false, "Custom A"),
	feature("MAX_TEAMSPACES", 5),
	feature("AI_REQUESTS_MONTHLY", 30, "AI requests"),
	feature("MAX_MEMBERS", 5),
];

const price = (id: string, amount: number): BillingPlan["prices"] => [
	{ id, billingInterval: "MONTHLY", currency: "VND", amount, provider: "STRIPE" },
];

const defaultPlans = (): BillingPlan[] => [
	{
		id: "free",
		code: "FREE",
		name: "Free",
		description: DEFAULT_PLAN_DESCRIPTIONS.FREE,
		features: unorderedFeatures(false),
		prices: [],
	},
	{
		id: "plus",
		code: "PLUS",
		name: "Plus",
		description: DEFAULT_PLAN_DESCRIPTIONS.PLUS,
		features: unorderedFeatures(true),
		prices: price("plus-m", 99000),
	},
	{
		id: "business",
		code: "BUSINESS",
		name: "Business",
		description: DEFAULT_PLAN_DESCRIPTIONS.BUSINESS,
		features: unorderedFeatures(true),
		prices: price("business-m", 249000),
	},
];

const subscription: WorkspaceSubscription = {
	subscriptionId: null,
	workspaceId: "ws-1",
	plan: { id: "free", code: "FREE", name: "Free" },
	planPriceId: null,
	provider: null,
	status: "ACTIVE",
	currentPeriodStart: null,
	currentPeriodEnd: null,
	cancelAtPeriodEnd: false,
	accessEndsAt: null,
};

function renderPlans(view: "dialog" | "pricing", locale: Locale) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	renderWithIntl(
		<QueryClientProvider client={client}>
			{view === "dialog" ? (
				<BillingDialog
					workspaceId='ws-1'
					workspaceName='Marketing'
					subscription={subscription}
				/>
			) : (
				<PricingPageContent />
			)}
		</QueryClientProvider>,
		{ locale },
	);
	if (view === "dialog") act(() => useBillingDialog.getState().setOpen(true));
}

const everyView = [
	["dialog", "en"],
	["dialog", "vi"],
	["pricing", "en"],
	["pricing", "vi"],
] as const;

beforeEach(() => {
	billingApi.getBillingPlans.mockResolvedValue({ items: defaultPlans() });
	useBillingDialog.setState({ open: false });
});
afterEach(() => vi.clearAllMocks());

describe("getPlanDescription", () => {
	it.each(["FREE", "PLUS", "BUSINESS"] as const)("translates the default text of %s", (code) => {
		expect(
			getPlanDescription({ code, description: DEFAULT_PLAN_DESCRIPTIONS[code] }, translate),
		).toBe(`translated ${code}`);
	});

	it.each([
		["text edited by an admin", "PLUS", "Our best plan"],
		["default text with extra spaces", "PLUS", `${DEFAULT_PLAN_DESCRIPTIONS.PLUS} `],
		["default text of another plan", "PLUS", DEFAULT_PLAN_DESCRIPTIONS.FREE],
		["default text on an unknown code", "TEAM", DEFAULT_PLAN_DESCRIPTIONS.PLUS],
		["code that matches an object method", "toString", "Custom"],
		["empty text", "FREE", ""],
		["null", "FREE", null],
	])("keeps the API value: %s", (_name, code, description) => {
		expect(getPlanDescription({ code, description }, translate)).toBe(description);
	});

	it("keeps the English messages equal to the default texts", () => {
		expect(en.billing.planDescriptions).toEqual(DEFAULT_PLAN_DESCRIPTIONS);
	});
});

describe("sortPlanFeatures", () => {
	it("puts known features first, keeps the API order of the rest and leaves the input alone", () => {
		const features = Object.freeze(unorderedFeatures(true));

		expect(sortPlanFeatures(features).map(({ code }) => code)).toEqual([
			"MAX_MEMBERS",
			"MAX_TEAMSPACES",
			"MAX_STORAGE_MB",
			"MAX_FILE_SIZE_MB",
			"PUBLIC_PAGE",
			"CUSTOM_B",
			"CUSTOM_A",
			"AI_REQUESTS_MONTHLY",
		]);
	});
});

describe("plan descriptions", () => {
	it.each(everyView)("shows the default texts in the %s in %s", async (view, locale) => {
		billingApi.getBillingPlans.mockResolvedValue({
			items: defaultPlans().map((plan) => ({ ...plan, name: `${plan.name} from API` })),
		});
		renderPlans(view, locale);

		await screen.findByRole("heading", { name: "Plus from API" });
		for (const text of Object.values(messages[locale].billing.planDescriptions)) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
	});

	it.each(everyView)("keeps admin text and other plans in the %s in %s", async (view, locale) => {
		const [free, plus, business] = defaultPlans();
		billingApi.getBillingPlans.mockResolvedValue({
			items: [
				{ ...free, description: null },
				{ ...plus, description: "Edited by an admin" },
				{ ...business, code: "TEAM", name: "Team", description: "A custom plan" },
			],
		});
		renderPlans(view, locale);

		expect(await screen.findByText("Edited by an admin")).toBeInTheDocument();
		expect(screen.getByText("A custom plan")).toBeInTheDocument();
		for (const text of Object.values(messages[locale].billing.planDescriptions)) {
			expect(screen.queryByText(text)).not.toBeInTheDocument();
		}
	});

	it.each(["en", "vi"] as const)("translates the pricing fallback in %s", (locale) => {
		billingApi.getBillingPlans.mockReturnValue(new Promise(() => {}));
		renderPlans("pricing", locale);

		for (const text of Object.values(messages[locale].billing.planDescriptions)) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
	});
});

describe("plan features in the dialog", () => {
	it("shows them in the pricing order without changing the API data", async () => {
		const items = defaultPlans();
		billingApi.getBillingPlans.mockResolvedValue({ items });
		renderPlans("dialog", "vi");

		const free = await screen.findByRole("region", { name: "Free" });
		expect(within(free).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
			"Tối đa 5 thành viên",
			"Tối đa 5 teamspace",
			"2 GB lưu trữ",
			"Tối đa 200 MB mỗi file",
			"Không xuất bản được page lên web",
			"Custom B: 2",
			"Custom A: Không",
		]);
		expect(items).toEqual(defaultPlans());
	});

	it("uses a grey minus only for features the plan does not have", async () => {
		renderPlans("dialog", "vi");

		const free = await screen.findByRole("region", { name: "Free" });
		const missing = within(free).getByText("Không xuất bản được page lên web");
		expect(missing).toHaveClass("text-muted-foreground");
		expect(missing.querySelector(".lucide-minus")).toHaveClass("text-muted-foreground");
		expect(missing.querySelector(".lucide-check")).toBeNull();

		const plus = screen.getByRole("region", { name: "Plus" });
		for (const text of ["Xuất bản page lên web", "Tối đa 5 thành viên"]) {
			const included = within(plus).getByText(text);
			expect(included).not.toHaveClass("text-muted-foreground");
			expect(included.querySelector(".lucide-check")).toHaveClass("text-emerald-500");
			expect(included.querySelector(".lucide-minus")).toBeNull();
		}
	});
});
