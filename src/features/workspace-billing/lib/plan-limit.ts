import axios from "axios";

import type { BillingPlan } from "@/entities/billing/model/billing.types";

export const PLAN_LIMIT_ERROR_CODE = "WORKSPACE_LIMIT_EXCEEDED";

export interface PlanLimitError {
	feature: string;
	limit: number | boolean;
}

export type PlanLimitAction = "upgrade" | "manage-storage" | null;

export interface LimitRequestTarget {
	feature: string;
	currentLimit: number;
}

export interface PlanLimitNotice {
	title: string;
	description: string;
	action: PlanLimitAction;
	actionLabel: string | null;
	requestMore: LimitRequestTarget | null;
}

export const REQUESTABLE_LIMIT_FEATURES = [
	"MAX_MEMBERS",
	"MAX_TEAMSPACES",
	"MAX_STORAGE_MB",
];

const LIMIT_COPY: Record<string, { title: string; unit: (count: number) => string }> = {
	MAX_MEMBERS: {
		title: "Member limit reached",
		unit: (count) => (count === 1 ? "member" : "members"),
	},
	MAX_TEAMSPACES: {
		title: "Teamspace limit reached",
		unit: (count) => (count === 1 ? "teamspace" : "teamspaces"),
	},
	MAX_STORAGE_MB: {
		title: "Storage limit reached",
		unit: () => "of storage",
	},
	MAX_FILE_SIZE_MB: {
		title: "File too large",
		unit: () => "per file",
	},
	MAX_FREE_WORKSPACES: {
		title: "Workspace limit reached",
		unit: (count) => (count === 1 ? "free workspace" : "free workspaces"),
	},
};

const BYTES_PER_MB = 1024 * 1024;

export function exceedsFileSizeLimit(fileSizeBytes: number, limitMb: number | boolean | undefined): boolean {
	return typeof limitMb === "number" && fileSizeBytes > limitMb * BYTES_PER_MB;
}

export function formatMegabytes(megabytes: number): string {
	return megabytes >= 1024
		? `${Number((megabytes / 1024).toFixed(1))} GB`
		: `${Number(megabytes.toFixed(1))} MB`;
}

export function suggestedLimitAmounts(currentLimit: number): number[] {
	const amounts = [Math.ceil(currentLimit * 1.5), currentLimit * 2, currentLimit * 3];
	return [...new Set(amounts.filter((amount) => amount > currentLimit))];
}

export function getPlanLimitError(error: unknown): PlanLimitError | null {
	if (!axios.isAxiosError<{ code?: string; details?: Partial<PlanLimitError> }>(error)) {
		return null;
	}
	const data = error.response?.data;
	if (data?.code !== PLAN_LIMIT_ERROR_CODE || typeof data.details?.feature !== "string") {
		return null;
	}
	const limit = data.details.limit;
	return {
		feature: data.details.feature,
		limit: typeof limit === "number" || typeof limit === "boolean" ? limit : false,
	};
}

export function isPlanLimitError(error: unknown): boolean {
	return getPlanLimitError(error) !== null;
}

interface PlanOffer {
	name: string;
	value: number | boolean;
}

export function findUpgradePlan(
	plans: BillingPlan[] | undefined,
	feature: string,
	limit: number | boolean,
): PlanOffer | null {
	const offers = (plans ?? []).flatMap((plan) =>
		plan.features
			.filter((planFeature) => planFeature.code === feature)
			.map((planFeature) => ({ name: plan.name, value: planFeature.value })),
	);
	if (typeof limit === "boolean") {
		return limit ? null : (offers.find((offer) => offer.value === true) ?? null);
	}
	return offers
		.filter((offer): offer is { name: string; value: number } =>
			typeof offer.value === "number" && offer.value > limit,
		)
		.reduce<PlanOffer | null>(
			(closest, offer) =>
				closest === null || offer.value < (closest.value as number) ? offer : closest,
			null,
		);
}

export function hasHigherPlanLimit(
	plans: BillingPlan[] | undefined,
	feature: string,
	limit: number | boolean,
): boolean {
	return !plans || findUpgradePlan(plans, feature, limit) !== null;
}

function formatAmount(feature: string, value: number): string {
	if (feature === "MAX_STORAGE_MB") return formatMegabytes(value);
	if (feature === "MAX_FILE_SIZE_MB") return `${formatMegabytes(value)} per file`;
	const unit = LIMIT_COPY[feature]?.unit(value);
	return unit ? `${value.toLocaleString("en-US")} ${unit}` : value.toLocaleString("en-US");
}

const VIDEO_LINK_HINT = " For long videos, paste a YouTube link into the video block instead.";

export function describePlanLimit(
	limitError: PlanLimitError,
	plans: BillingPlan[] | undefined,
	canManageBilling: boolean | undefined,
): PlanLimitNotice {
	const notice = describeLimit(limitError, plans, canManageBilling);
	return limitError.feature === "MAX_FILE_SIZE_MB"
		? { ...notice, description: notice.description + VIDEO_LINK_HINT }
		: notice;
}

function describeLimit(
	limitError: PlanLimitError,
	plans: BillingPlan[] | undefined,
	canManageBilling: boolean | undefined,
): PlanLimitNotice {
	const { feature, limit } = limitError;
	const isPublishing = typeof limit === "boolean";
	const title = isPublishing
		? "Publishing isn't included in your plan"
		: (LIMIT_COPY[feature]?.title ?? "Plan limit reached");
	const current = isPublishing ? "" : `Your plan includes ${formatAmount(feature, limit)}. `;
	const base = { title, requestMore: null };

	if (hasHigherPlanLimit(plans, feature, limit)) {
		const offer = findUpgradePlan(plans, feature, limit);
		const gain = !offer
			? "get more"
			: isPublishing
				? "publish pages to the web"
				: `get up to ${formatAmount(feature, offer.value as number)}`;
		const target = offer ? offer.name : "a higher plan";

		if (canManageBilling === false) {
			return {
				...base,
				description: `${current}Only workspace owners can change the plan. Ask an owner to upgrade to ${target} to ${gain}.`,
				action: null,
				actionLabel: null,
			};
		}
		return {
			...base,
			description: `${current}Upgrade to ${target} to ${gain}.`,
			action: canManageBilling ? "upgrade" : null,
			actionLabel: canManageBilling ? (offer ? `Upgrade to ${offer.name}` : "Upgrade") : null,
		};
	}

	const requestMore =
		canManageBilling && typeof limit === "number" && REQUESTABLE_LIMIT_FEATURES.includes(feature)
			? { feature, currentLimit: limit }
			: null;
	const askHint = requestMore ? " You can request more for this workspace." : "";

	if (feature === "MAX_STORAGE_MB") {
		return {
			...base,
			requestMore,
			description: `${current}This is the highest storage available. Delete files you no longer need to free up space.${askHint}`,
			action: "manage-storage",
			actionLabel: "Manage storage",
		};
	}
	return {
		...base,
		requestMore,
		description: `${current}This is the highest limit available on any plan.${askHint}`,
		action: null,
		actionLabel: null,
	};
}
