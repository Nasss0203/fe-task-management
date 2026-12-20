import apiClient from "@/shared/api/api-client";

import type {
	BillingApiResponse,
	BillingCheckout,
	BillingPlansResponse,
	BillingPrice,
	CheckoutQuote,
	CreateBillingCheckoutInput,
	CreateWorkspaceLimitRequestInput,
	PaymentOrderHistoryItem,
	WorkspaceEntitlements,
	WorkspaceLimitRequest,
	WorkspaceSubscription,
} from "../model/billing.types";

export async function getWorkspacePaymentOrders(
	workspaceId: string,
	signal?: AbortSignal,
): Promise<PaymentOrderHistoryItem[]> {
	const response = await apiClient.get<
		BillingApiResponse<PaymentOrderHistoryItem[]>
	>(`/billing/workspaces/${workspaceId}/payment-orders`, { signal });

	return response.data.data;
}

export async function getBillingPlans(): Promise<BillingPlansResponse> {
	const response =
		await apiClient.get<BillingApiResponse<BillingPlansResponse>>(
			"/billing/plans",
		);

	return {
		...response.data.data,
		items: response.data.data.items.map((plan) => ({
			...plan,
			prices: plan.prices.filter(
				(price: BillingPrice & { provider?: string }) =>
					(price.provider ?? "STRIPE") === "STRIPE",
			),
		})),
	};
}

export async function getWorkspaceSubscription(
	workspaceId: string,
	signal?: AbortSignal,
): Promise<WorkspaceSubscription> {
	const response = await apiClient.get<
		BillingApiResponse<WorkspaceSubscription>
	>(`/billing/workspaces/${workspaceId}/subscription`, { signal });

	return response.data.data;
}

export async function getWorkspaceEntitlements(
	workspaceId: string,
	signal?: AbortSignal,
): Promise<WorkspaceEntitlements> {
	const response = await apiClient.get<
		BillingApiResponse<WorkspaceEntitlements>
	>(`/billing/workspaces/${workspaceId}/entitlements`, { signal });

	return response.data.data;
}

export async function createWorkspaceLimitRequest(
	workspaceId: string,
	input: CreateWorkspaceLimitRequestInput,
): Promise<WorkspaceLimitRequest> {
	const response = await apiClient.post<
		BillingApiResponse<WorkspaceLimitRequest>
	>(`/billing/workspaces/${workspaceId}/limit-requests`, input);

	return response.data.data;
}

export async function cancelWorkspaceSubscription(
	workspaceId: string,
): Promise<WorkspaceSubscription> {
	const response = await apiClient.post<
		BillingApiResponse<WorkspaceSubscription>
	>(`/billing/workspaces/${workspaceId}/subscription/cancel`);

	return response.data.data;
}

export async function resumeWorkspaceSubscription(
	workspaceId: string,
): Promise<WorkspaceSubscription> {
	const response = await apiClient.post<
		BillingApiResponse<WorkspaceSubscription>
	>(`/billing/workspaces/${workspaceId}/subscription/resume`);

	return response.data.data;
}

export async function getCheckoutQuote(
	workspaceId: string,
	planPriceId: string,
	signal?: AbortSignal,
): Promise<CheckoutQuote> {
	const response = await apiClient.get<BillingApiResponse<CheckoutQuote>>(
		`/billing/workspaces/${workspaceId}/checkout-quote`,
		{ params: { planPriceId }, signal },
	);

	return response.data.data;
}

export async function createBillingCheckout(
	input: CreateBillingCheckoutInput,
): Promise<BillingCheckout> {
	const response = await apiClient.post<BillingApiResponse<BillingCheckout>>(
		"/billing/checkout",
		input,
		{
			timeout: 30_000,
		},
	);

	return response.data.data;
}

/**
 * Chỉ cho phép các trang checkout sandbox đang sử dụng.
 */
export function navigateToBillingCheckout(checkout: BillingCheckout): void {
	const url = new URL(checkout.checkoutUrl);

	if (
		checkout.provider !== "STRIPE" ||
		checkout.checkoutMethod !== "GET" ||
		url.hostname !== "checkout.stripe.com" ||
		url.protocol !== "https:" ||
		url.username ||
		url.password ||
		url.port
	) {
		throw new Error("Invalid checkout URL.");
	}

	window.location.assign(checkout.checkoutUrl);
}
