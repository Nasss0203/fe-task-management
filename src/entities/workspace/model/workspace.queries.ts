import { useQuery } from "@tanstack/react-query";

import { REALTIME_STALE_MS } from "@/shared/realtime/realtime-stale-time";
import { workspaceApi } from "../api/workspace.api";

export const workspaceKeys = {
	all: ["workspaces"] as const,

	starters: ["workspace-starters"] as const,

	trash: ["workspaces", "trash"] as const,

	detail: (workspaceId: string) => ["workspaces", workspaceId] as const,

	access: (workspaceId: string) =>
		["workspaces", workspaceId, "access"] as const,

	overview: (workspaceId: string) =>
		["workspaces", workspaceId, "overview"] as const,
};

export function useWorkspaces() {
	return useQuery({
		queryKey: workspaceKeys.all,
		queryFn: ({ signal }) => workspaceApi.getAll(signal),
	});
}

export function useDeletedWorkspaces(enabled = true) {
	return useQuery({
		queryKey: workspaceKeys.trash,
		queryFn: ({ signal }) => workspaceApi.getTrash(signal),
		enabled,
	});
}

export function useWorkspaceStarters(enabled = true) {
	return useQuery({
		queryKey: workspaceKeys.starters,
		queryFn: ({ signal }) => workspaceApi.getStarters(signal),
		staleTime: Infinity,
		enabled,
	});
}

export function useWorkspace(workspaceId: string) {
	return useQuery({
		queryKey: workspaceKeys.detail(workspaceId),
		queryFn: ({ signal }) => workspaceApi.getById(workspaceId, signal),
		enabled: Boolean(workspaceId),
	});
}

export function useWorkspaceOverview(workspaceId?: string) {
	return useQuery({
		queryKey: workspaceKeys.overview(workspaceId ?? ""),
		queryFn: ({ signal }) => workspaceApi.getOverview(workspaceId!, signal),
		enabled: Boolean(workspaceId),
	});
}

export function useWorkspaceAccess(workspaceId: string) {
	return useQuery({
		queryKey: workspaceKeys.access(workspaceId),
		queryFn: ({ signal }) => workspaceApi.getAccess(workspaceId, signal),
		enabled: Boolean(workspaceId),
		staleTime: REALTIME_STALE_MS,
	});
}
