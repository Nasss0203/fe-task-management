export type BillingProvider = "SEPAY" | "STRIPE";

export type BillingInterval = "MONTHLY" | "YEARLY";

export type WorkspaceSubscriptionStatus =
	| "PENDING"
	| "ACTIVE"
	| "PAST_DUE"
	| "CANCELED"
	| "EXPIRED";

export interface BillingFeature {
	id: string;
	featureId: string;
	code: string;
	name: string;
	description: string;
	valueType: "NUMBER" | "BOOLEAN";
	value: number | boolean;
}

export interface BillingPrice {
	id: string;
	billingInterval: BillingInterval;
	currency: string;
	amount: number;
	provider: BillingProvider;
}

export interface BillingPlan {
	id: string;
	code: string;
	name: string;
	description: string;
	features: BillingFeature[];
	prices: BillingPrice[];
}

export interface BillingPlansResponse {
	items: BillingPlan[];
}

export interface WorkspaceSubscription {
	subscriptionId: string | null;
	workspaceId: string;
	plan: {
		id: string;
		code: string;
		name: string;
	};
	planPriceId: string | null;
	provider: BillingProvider | null;
	status: WorkspaceSubscriptionStatus;
	currentPeriodStart: string | null;
	currentPeriodEnd: string | null;
	cancelAtPeriodEnd: boolean;
	accessEndsAt: string | null;
}

export interface WorkspaceEntitlementFeature {
	code: string;
	name: string;
	valueType: "NUMBER" | "BOOLEAN";
	limit: number | boolean;
	usage: number | null;
}

export interface WorkspaceEntitlements {
	workspaceId: string;
	plan: {
		id: string;
		code: string;
		name: string;
	};
	periodStart: string | null;
	periodEnd: string | null;
	usagePeriod: {
		start: string;
		end: string;
	};
	features: WorkspaceEntitlementFeature[];
}

export type PaymentOrderStatus =
	| "PENDING"
	| "PAID"
	| "FAILED"
	| "EXPIRED"
	| "CANCELED";

export interface PaymentOrderHistoryItem {
	id: string;
	orderCode: string;
	planCode: string;
	planName: string;
	billingInterval: BillingInterval;
	provider: BillingProvider;
	amount: number;
	creditAmount: number;
	currency: string;
	status: PaymentOrderStatus;
	paidAt: string | null;
	createdAt: string;
}

export interface BillingApiResponse<T> {
	statusCode: number;
	message: string;
	data: T;
}

export interface CreateBillingCheckoutInput {
	workspaceId: string;
	planPriceId: string;
}

export interface BillingCheckout {
	paymentOrderId: string;
	workspaceId: string;
	planPriceId: string;
	orderCode: string;
	amount: number;
	creditAmount: number;
	currency: string;
	provider: BillingProvider;
	status: string;
	expiresAt: string;
	checkoutUrl: string;
	checkoutMethod: "GET" | "POST";
	checkoutFields: Record<string, string | number>;
}

export interface CheckoutQuote {
	planPriceId: string;
	listAmount: number;
	creditAmount: number;
	amount: number;
	currency: string;
	blocked: {
		code: "PLAN_DOWNGRADE_NOT_ALLOWED" | "PLAN_CHANGE_CREDIT_TOO_HIGH";
		availableFrom: string;
	} | null;
}

export type WorkspaceLimitRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface WorkspaceLimitRequest {
	id: string;
	workspaceId: string;
	featureCode: string;
	requestedAmount: number;
	reason: string;
	status: WorkspaceLimitRequestStatus;
	requestedBy: string | null;
	grantedAmount: number | null;
	rejectionReason: string | null;
	reviewedAt: string | null;
	createdAt: string;
}

export interface CreateWorkspaceLimitRequestInput {
	featureCode: string;
	requestedAmount: number;
	reason: string;
}
