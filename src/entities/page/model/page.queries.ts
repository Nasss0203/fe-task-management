import {
	keepPreviousData,
	type Query,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect } from "react";

import { pageApi } from "../api/page.api";
import type { PageSearchFilters } from "./page.types";
import { compareCodeUnits } from "@/shared/lib/compare-code-units";
import { REALTIME_STALE_MS } from "@/shared/realtime/realtime-stale-time";

export const pageKeys = {
	all: ["pages"] as const,

	presets: ["page-presets"] as const,

	byWorkspace: (workspaceId: string) =>
		["pages", "workspace", workspaceId] as const,

	// Nested under byWorkspace so every page-list invalidation refreshes it too.
	databases: (workspaceId: string) =>
		["pages", "workspace", workspaceId, "databases"] as const,

	deletedDatabases: (workspaceId: string) =>
		["pages", "workspace", workspaceId, "databases", "trash"] as const,

	favorites: (workspaceId: string) =>
		["pages", "favorites", workspaceId] as const,

	recentVisits: (workspaceId: string) =>
		["pages", "recent-visits", workspaceId] as const,

	detail: (pageId: string) => ["pages", "detail", pageId] as const,

	sharedDetail: (pageId: string, shareToken: string) =>
		["pages", "shared-detail", pageId, shareToken] as const,

	trash: (workspaceId: string) => ["pages", "trash", workspaceId] as const,

	search: (
		workspaceId: string,
		query: string,
		filters: PageSearchFilters = {},
	) => ["pages", "search", workspaceId, query, filters] as const,

	mentionTitlesByWorkspace: (workspaceId: string) =>
		["pages", "mention-titles", workspaceId] as const,

	mentionTitles: (workspaceId: string, pageIds: string[]) =>
		["pages", "mention-titles", workspaceId, ...pageIds] as const,

	databaseMentionTitles: (workspaceId: string, databaseIds: string[]) =>
		["pages", "database-mention-titles", workspaceId, ...databaseIds] as const,
};

export function usePageSearch(
	workspaceId: string | undefined,
	query: string,
	enabled = true,
	filters: PageSearchFilters = {},
) {
	return useQuery({
		queryKey: pageKeys.search(workspaceId ?? "", query, filters),
		queryFn: ({ signal }) =>
			pageApi.search(workspaceId!, query, signal, filters),
		enabled: Boolean(workspaceId) && enabled,
		placeholderData: keepPreviousData,
		staleTime: 30_000,
	});
}

export function usePageMentionTitles(
	workspaceId: string | undefined,
	pageIds: string[],
	enabled = true,
) {
	const ids = [...pageIds].sort(compareCodeUnits);

	return useQuery({
		queryKey: pageKeys.mentionTitles(workspaceId ?? "", ids),
		queryFn: ({ signal }) => pageApi.mentionTitles(workspaceId!, ids, signal),
		enabled: Boolean(workspaceId) && ids.length > 0 && enabled,
		staleTime: 30_000,
		placeholderData: keepPreviousData,
	});
}

export function useDatabaseMentionTitles(
	workspaceId: string | undefined,
	databaseIds: string[],
	enabled = true,
) {
	const ids = [...databaseIds].sort(compareCodeUnits);

	return useQuery({
		queryKey: pageKeys.databaseMentionTitles(workspaceId ?? "", ids),
		queryFn: ({ signal }) =>
			pageApi.databaseMentionTitles(workspaceId!, ids, signal),
		enabled: Boolean(workspaceId) && ids.length > 0 && enabled,
		staleTime: 30_000,
		placeholderData: keepPreviousData,
	});
}

export function usePagesByWorkspace(workspaceId?: string, enabled = true) {
	return useQuery({
		queryKey: pageKeys.byWorkspace(workspaceId ?? ""),

		queryFn: ({ signal }) => pageApi.getByWorkspace(workspaceId!, signal),

		enabled: Boolean(workspaceId) && enabled,

		staleTime: REALTIME_STALE_MS,
	});
}

export function useWorkspaceDatabases(workspaceId?: string, enabled = true) {
	return useQuery({
		queryKey: pageKeys.databases(workspaceId ?? ""),

		queryFn: ({ signal }) =>
			pageApi.getDatabasesByWorkspace(workspaceId!, signal),

		enabled: Boolean(workspaceId) && enabled,
	});
}

export function useDeletedWorkspaceDatabases(workspaceId?: string) {
	return useQuery({
		queryKey: pageKeys.deletedDatabases(workspaceId ?? ""),

		queryFn: ({ signal }) =>
			pageApi.getDeletedDatabasesByWorkspace(workspaceId!, signal),

		enabled: Boolean(workspaceId),
	});
}

/** Sidebar + Trash database lists of any workspace, for callers that only know a page. */
export function isDatabaseListQuery(query: Query) {
	return query.queryKey[0] === "pages" && query.queryKey[3] === "databases";
}

export function usePageFavorites(workspaceId?: string) {
	return useQuery({
		queryKey: pageKeys.favorites(workspaceId ?? ""),

		queryFn: ({ signal }) => pageApi.getFavorites(workspaceId!, signal),

		enabled: Boolean(workspaceId),

		staleTime: REALTIME_STALE_MS,
	});
}

export function useRecentPageVisits(workspaceId?: string) {
	return useQuery({
		queryKey: pageKeys.recentVisits(workspaceId ?? ""),

		queryFn: ({ signal }) => pageApi.getRecentVisits(workspaceId!, signal),

		enabled: Boolean(workspaceId),
	});
}

export function useRecordPageVisit(pageId?: string, workspaceId?: string) {
	const queryClient = useQueryClient();

	useEffect(() => {
		if (!pageId || !workspaceId) return;

		pageApi
			.recordVisit(pageId)
			.then(() =>
				queryClient.invalidateQueries({
					queryKey: pageKeys.recentVisits(workspaceId),
				}),
			)
			.catch(() => undefined);
	}, [pageId, workspaceId, queryClient]);
}

export function usePage(pageId?: string, enabled = true) {
	return useQuery({
		queryKey: pageKeys.detail(pageId ?? ""),

		queryFn: ({ signal }) => pageApi.getById(pageId!, signal),

		enabled: Boolean(pageId) && enabled,

		retry: retryUnlessAccessDenied,

		staleTime: REALTIME_STALE_MS,
	});
}

const ACCESS_DENIED_STATUSES = new Set([403, 404]);

function retryUnlessAccessDenied(failureCount: number, error: unknown) {
	const status = isAxiosError(error) ? error.response?.status : undefined;
	if (status !== undefined && ACCESS_DENIED_STATUSES.has(status)) return false;
	return failureCount < 3;
}

export function useSharedPage(
	pageId?: string,
	shareToken?: string,
	enabled = true,
) {
	return useQuery({
		queryKey: pageKeys.sharedDetail(pageId ?? "", shareToken ?? ""),

		queryFn: ({ signal }) => pageApi.getById(pageId!, signal, shareToken!),

		enabled: Boolean(pageId) && Boolean(shareToken) && enabled,
	});
}

export function useTrashPages(workspaceId?: string) {
	return useQuery({
		queryKey: pageKeys.trash(workspaceId ?? ""),

		queryFn: ({ signal }) => pageApi.getTrash(workspaceId!, signal),

		enabled: Boolean(workspaceId),
	});
}

export function usePagePresets(enabled = true) {
	return useQuery({
		queryKey: pageKeys.presets,
		queryFn: ({ signal }) => pageApi.getPresets(signal),
		staleTime: Infinity,
		enabled,
	});
}
