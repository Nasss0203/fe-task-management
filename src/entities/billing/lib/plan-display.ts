import type { BillingFeature, BillingPlan, BillingPrice } from "../model/billing.types";

export const PLAN_FEATURE_CODES = [
	"MAX_MEMBERS",
	"MAX_TEAMSPACES",
	"MAX_STORAGE_MB",
	"MAX_FILE_SIZE_MB",
	"PUBLIC_PAGE",
] as const;

export const DEFAULT_PLAN_DESCRIPTIONS = {
	FREE: "For individuals and small teams getting started.",
	PLUS: "For growing teams that need higher usage limits.",
	BUSINESS: "For larger teams that need expanded capacity.",
} as const;

type DefaultPlanCode = keyof typeof DEFAULT_PLAN_DESCRIPTIONS;

const DEFAULT_PLAN_CODES = Object.keys(DEFAULT_PLAN_DESCRIPTIONS) as DefaultPlanCode[];

export function getPlanDescription(
	plan: Pick<BillingPlan, "code"> & { description: string | null },
	translate: (code: DefaultPlanCode) => string,
): string | null {
	const defaultCode = DEFAULT_PLAN_CODES.find(
		(code) => code === plan.code && DEFAULT_PLAN_DESCRIPTIONS[code] === plan.description,
	);
	return defaultCode ? translate(defaultCode) : plan.description;
}

export function getYearlySavings(plan: BillingPlan, price: BillingPrice | undefined): number {
	if (price?.billingInterval !== "YEARLY") return 0;
	const monthly = plan.prices.find(
		(item) => item.billingInterval === "MONTHLY" && item.currency === price.currency,
	);
	return monthly ? Math.max(0, monthly.amount * 12 - price.amount) : 0;
}

function featureRank(code: string): number {
	const index = PLAN_FEATURE_CODES.findIndex((featureCode) => featureCode === code);
	return index === -1 ? PLAN_FEATURE_CODES.length : index;
}

export function sortPlanFeatures(features: readonly BillingFeature[]): BillingFeature[] {
	return [...features].sort((a, b) => featureRank(a.code) - featureRank(b.code));
}
