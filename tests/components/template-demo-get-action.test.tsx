import React, { type PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { templateApi } from "@/entities/template/api/template.api";
import type {
	PublicTemplateListItem,
	TemplatePurchase,
	UsableTemplateVersion,
	UsableTemplateVersionsResponse,
} from "@/entities/template/model/template.types";
import { TemplateDemoGetAction } from "@/widgets/landing/templates/ui/template-demo-get-action";

import { publicTemplate } from "../fixtures/public-template";

const navigation = vi.hoisted(() => ({ navigateToCheckout: vi.fn() }));
vi.mock(
	"@/features/template-purchase/model/navigate-to-checkout",
	() => navigation,
);
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({
	usePathname: () => "/templates/public-template/versions/v-1/preview",
	useSearchParams: () => new URLSearchParams("back=/templates/public-template"),
}));

const DETAIL = "/templates/public-template";
const paidTemplate: PublicTemplateListItem = {
	...publicTemplate,
	offer_type: "PAID",
	price_amount: 50000,
	currency: "VND",
};

let client: QueryClient;

function wrapper({ children }: PropsWithChildren) {
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderAction(userId?: string) {
	return render(
		<TemplateDemoGetAction
			templateId={paidTemplate.id}
			userId={userId}
			detailHref={DETAIL}
		/>,
		{ wrapper },
	);
}

function usable(isCurrent: boolean): UsableTemplateVersionsResponse {
	return {
		items: [
			{ id: "v-1", version_number: 1, is_current: isCurrent } as UsableTemplateVersion,
		],
	} as UsableTemplateVersionsResponse;
}

beforeEach(() => {
	client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: 0 } },
	});
	window.sessionStorage.clear();
	vi.spyOn(templateApi, "getPublicById").mockResolvedValue(paidTemplate);
	vi.spyOn(templateApi, "listUsableVersions").mockResolvedValue(usable(false));
});

afterEach(() => {
	vi.restoreAllMocks();
	navigation.navigateToCheckout.mockReset();
});

describe("TemplateDemoGetAction", () => {
	it("opens checkout for a paid template the user does not own", async () => {
		const createPurchase = vi
			.spyOn(templateApi, "createPurchase")
			.mockResolvedValue({ id: "purchase-1", status: "PENDING" } as TemplatePurchase);
		vi.spyOn(templateApi, "createPurchaseCheckout").mockResolvedValue({
			checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test",
			checkoutMethod: "GET",
		});

		renderAction("buyer");
		const button = await screen.findByRole("button", {
			name: /Buy template — ₫50,000/,
		});
		await userEvent.click(button);
		await userEvent.click(button);

		await waitFor(() =>
			expect(navigation.navigateToCheckout).toHaveBeenCalledWith(
				"https://checkout.stripe.com/c/pay/cs_test",
			),
		);
		expect(createPurchase).toHaveBeenCalledTimes(1);
	});

	it("links an owner to the detail page without creating a purchase", async () => {
		vi.mocked(templateApi.listUsableVersions).mockResolvedValue(usable(true));
		const createPurchase = vi.spyOn(templateApi, "createPurchase");

		renderAction("buyer");

		expect(
			await screen.findByRole("link", { name: "Use template" }),
		).toHaveAttribute("href", DETAIL);
		expect(createPurchase).not.toHaveBeenCalled();
	});

	it("keeps free templates on the detail page link", async () => {
		vi.mocked(templateApi.getPublicById).mockResolvedValue(publicTemplate);

		renderAction("buyer");

		expect(
			await screen.findByRole("link", { name: "Get template" }),
		).toHaveAttribute("href", DETAIL);
	});

	it("sends a signed-out visitor to sign in and back to the demo", async () => {
		renderAction();

		expect(
			await screen.findByRole("link", { name: "Sign in to buy" }),
		).toHaveAttribute(
			"href",
			`/sign-in?next=${encodeURIComponent(
				"/templates/public-template/versions/v-1/preview?back=%2Ftemplates%2Fpublic-template",
			)}`,
		);
		expect(templateApi.listUsableVersions).not.toHaveBeenCalled();
	});
});
