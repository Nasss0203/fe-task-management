import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { getBillingPlans, getWorkspaceEntitlements } from "@/entities/billing/api/billing.api";
import { billingKeys } from "@/entities/billing/model/billing.queries";
import { workspaceApi } from "@/entities/workspace/api/workspace.api";
import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";

import {
	describePlanLimit,
	exceedsFileSizeLimit,
	getPlanLimitError,
	type PlanLimitError,
	type PlanLimitTranslator,
} from "../lib/plan-limit";
import { usePlanLimitDialog } from "./use-plan-limit-dialog";

async function loadCanManageBilling(queryClient: QueryClient, workspaceId: string | undefined) {
	if (!workspaceId) return undefined;
	try {
		const access = await queryClient.ensureQueryData({
			queryKey: workspaceKeys.access(workspaceId),
			queryFn: ({ signal }) => workspaceApi.getAccess(workspaceId, signal),
		});
		return access.permissions.includes("workspace.update");
	} catch {
		return undefined;
	}
}

async function loadPlans(queryClient: QueryClient) {
	try {
		const plans = await queryClient.ensureQueryData({
			queryKey: billingKeys.plans(),
			queryFn: getBillingPlans,
		});
		return plans.items;
	} catch {
		return undefined;
	}
}

async function showPlanLimitDialog(
	queryClient: QueryClient,
	workspaceId: string | undefined,
	limitError: PlanLimitError,
	t: PlanLimitTranslator,
) {
	const [plans, canManageBilling] = await Promise.all([
		loadPlans(queryClient),
		loadCanManageBilling(queryClient, workspaceId),
	]);
	usePlanLimitDialog
		.getState()
		.show(describePlanLimit(limitError, plans, canManageBilling, t), workspaceId);
}

export function usePlanLimitNotifier(workspaceId: string | undefined) {
	const queryClient = useQueryClient();
	const t = useTranslations("billing.planLimit");

	return useCallback(
		(error: unknown): boolean => {
			const limitError = getPlanLimitError(error);
			if (!limitError) return false;

			void showPlanLimitDialog(queryClient, workspaceId, limitError, t);
			return true;
		},
		[queryClient, workspaceId, t],
	);
}

const FILE_SIZE_FEATURE = "MAX_FILE_SIZE_MB";

async function loadFileSizeLimit(queryClient: QueryClient, workspaceId: string) {
	try {
		const entitlements = await queryClient.ensureQueryData({
			queryKey: billingKeys.workspaceEntitlements(workspaceId),
			queryFn: ({ signal }) => getWorkspaceEntitlements(workspaceId, signal),
		});
		return entitlements.features.find((feature) => feature.code === FILE_SIZE_FEATURE)?.limit;
	} catch {
		return undefined;
	}
}

export function useFileSizeLimitGuard(workspaceId: string | undefined) {
	const queryClient = useQueryClient();
	const t = useTranslations("billing.planLimit");

	return useCallback(
		async (file: File): Promise<boolean> => {
			if (!workspaceId) return true;

			const limit = await loadFileSizeLimit(queryClient, workspaceId);
			if (typeof limit !== "number" || !exceedsFileSizeLimit(file.size, limit)) return true;

			await showPlanLimitDialog(
				queryClient,
				workspaceId,
				{ feature: FILE_SIZE_FEATURE, limit },
				t,
			);
			return false;
		},
		[queryClient, workspaceId, t],
	);
}
