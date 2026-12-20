"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { workspaceExportApi } from "../api/workspace-export.api";
import type { WorkspaceExport } from "./workspace-export.types";

export const WORKSPACE_EXPORT_POLL_MS = 30_000;

export const workspaceExportKeys = {
	all: ["workspace-exports"] as const,
	list: (workspaceId: string) => ["workspace-exports", workspaceId] as const,
};

export const isWorkspaceExportActive = (record: WorkspaceExport) =>
	record.status === "QUEUED" || record.status === "RUNNING";

export function useWorkspaceExports(workspaceId: string) {
	return useQuery({
		queryKey: workspaceExportKeys.list(workspaceId),
		queryFn: ({ signal }) => workspaceExportApi.list(workspaceId, signal),
		enabled: Boolean(workspaceId),
		refetchInterval: (query) =>
			query.state.data?.some(isWorkspaceExportActive)
				? WORKSPACE_EXPORT_POLL_MS
				: false,
	});
}

export function useRequestWorkspaceExport(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => workspaceExportApi.request(workspaceId),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: workspaceExportKeys.list(workspaceId),
			}),
	});
}

export function useWorkspaceExportDownloadUrl(workspaceId: string) {
	return useMutation({
		mutationFn: (exportId: string) =>
			workspaceExportApi.createDownloadUrl(workspaceId, exportId),
	});
}
