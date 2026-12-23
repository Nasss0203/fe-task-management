import { useQuery } from "@tanstack/react-query";

import { REALTIME_STALE_MS } from "@/shared/realtime/realtime-stale-time";
import { pageShareApi } from "../api/page-share.api";

export const pageShareKeys = {
	all: ["page-shares"] as const,

	sharedWithMe: () => [...pageShareKeys.all, "shared-with-me"] as const,

	byPage: (pageId: string) => [...pageShareKeys.all, "page", pageId] as const,

	candidates: (pageId: string) =>
		[...pageShareKeys.all, "candidates", pageId] as const,

	candidate: (pageId: string, query: string) =>
		[...pageShareKeys.candidates(pageId), query] as const,

	setting: (pageId: string) =>
		[...pageShareKeys.all, "setting", pageId] as const,

	access: (pageId: string) =>
		[...pageShareKeys.all, "access", pageId] as const,

	/**
	 * Resolve stable Share Link token.
	 */
	resolve: (token: string) =>
		[...pageShareKeys.all, "resolve", token] as const,
};

export function useSharedWithMePages() {
	return useQuery({
		queryKey: pageShareKeys.sharedWithMe(),

		queryFn: pageShareApi.getSharedWithMePages,

		staleTime: REALTIME_STALE_MS,
	});
}

export function usePageAccess(pageId: string, enabled = true) {
	return useQuery({
		queryKey: pageShareKeys.access(pageId),
		queryFn: () => pageShareApi.getPageAccess(pageId),
		enabled: Boolean(pageId) && enabled,

		retry: false,

		staleTime: REALTIME_STALE_MS,
	});
}
export function usePageShares(pageId: string, enabled = true) {
	return useQuery({
		queryKey: pageShareKeys.byPage(pageId),

		queryFn: () => pageShareApi.getPageShares(pageId),

		enabled: Boolean(pageId) && enabled,

		staleTime: REALTIME_STALE_MS,
	});
}

export function usePageShareCandidates(
	pageId: string,
	query: string,
	enabled = true,
) {
	const keyword = query.trim();

	return useQuery({
		queryKey: pageShareKeys.candidate(pageId, keyword),

		queryFn: () => pageShareApi.getPageShareCandidates(pageId, keyword),

		enabled: Boolean(pageId) && enabled && keyword.length >= 2,
	});
}

export function usePageShareSetting(pageId: string, enabled = true) {
	return useQuery({
		queryKey: pageShareKeys.setting(pageId),

		queryFn: () => pageShareApi.getPageShareSetting(pageId),

		enabled: Boolean(pageId) && enabled,

		staleTime: REALTIME_STALE_MS,
	});
}

export function useResolvePageShareLink(token: string, enabled = true) {
	return useQuery({
		queryKey: pageShareKeys.resolve(token),
		queryFn: () => pageShareApi.resolvePageShareLink(token),
		enabled: Boolean(token) && enabled,
		retry: false,
	});
}
