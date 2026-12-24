import { useMutation, useQueryClient } from "@tanstack/react-query";

import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";

import {
	cancelWorkspaceSubscription,
	createWorkspaceLimitRequest,
	resumeWorkspaceSubscription,
} from "../api/billing.api";
import { billingKeys } from "./billing.queries";

import type {
	CreateWorkspaceLimitRequestInput,
	WorkspaceSubscription,
} from "./billing.types";

function useSubscriptionMutation(
	workspaceId: string,
	mutationFn: (workspaceId: string) => Promise<WorkspaceSubscription>,
) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => mutationFn(workspaceId),
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({
					queryKey: billingKeys.workspaceSubscription(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: billingKeys.workspaceEntitlements(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: workspaceKeys.all,
					exact: true,
				}),
			]),
	});
}

export function useCancelSubscription(workspaceId: string) {
	return useSubscriptionMutation(workspaceId, cancelWorkspaceSubscription);
}

export function useResumeSubscription(workspaceId: string) {
	return useSubscriptionMutation(workspaceId, resumeWorkspaceSubscription);
}

export function useCreateWorkspaceLimitRequest(workspaceId: string) {
	return useMutation({
		mutationFn: (input: CreateWorkspaceLimitRequestInput) =>
			createWorkspaceLimitRequest(workspaceId, input),
	});
}
