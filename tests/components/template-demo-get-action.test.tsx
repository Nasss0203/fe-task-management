import React, { type PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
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
const routerPush = vi.hoisted(() => vi.fn());
const workspaces = vi.hoisted(() => [
	{ id: "ws-1", name: "Engineering Team" },
	{ id: "ws-2", name: "Product Marketing" },
]);
vi.mock(
	"@/features/template-purchase/model/navigate-to-checkout",
	() => navigation,
);
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: routerPush }),
	usePathname: () => "/templates/public-template/versions/v-1/preview",
	useSearchParams: () => new URLSearchParams("back=/templates/public-template"),
}));

vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: { id: "buyer", lastActiveWorkspaceId: "ws-1" } }),
}));
vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useWorkspaces: () => ({ data: workspaces }),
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
	routerPush.mockReset();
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

	it("lets an owner pick a workspace in the demo and opens the new page", async () => {
		vi.mocked(templateApi.listUsableVersions).mockResolvedValue(usable(true));
		const createPurchase = vi.spyOn(templateApi, "createPurchase");
		const useTemplate = vi
			.spyOn(templateApi, "useTemplate")
			.mockResolvedValue({ pageId: "page-new" });

		renderAction("buyer");
		await userEvent.click(
			await screen.findByRole("button", { name: "Use template" }),
		);

		const dialog = await screen.findByRole("dialog");
		expect(useTemplate).not.toHaveBeenCalled();
		await userEvent.click(within(dialog).getByRole("combobox"));
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Product Marketing" }),
		);
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Use template" }),
		);

		await waitFor(() =>
			expect(routerPush).toHaveBeenCalledWith("/page/page-new"),
		);
		expect(useTemplate).toHaveBeenCalledExactlyOnceWith(paidTemplate.id, "v-1", {
			workspace_id: "ws-2",
		});
		expect(createPurchase).not.toHaveBeenCalled();
	});

	it("keeps the dialog open and stays in the demo when using the template fails", async () => {
		vi.mocked(templateApi.listUsableVersions).mockResolvedValue(usable(true));
		vi.spyOn(templateApi, "useTemplate").mockRejectedValue(new Error("network"));

		renderAction("buyer");
		await userEvent.click(
			await screen.findByRole("button", { name: "Use template" }),
		);
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Use template" }),
		);

		expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
		expect(routerPush).not.toHaveBeenCalled();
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
