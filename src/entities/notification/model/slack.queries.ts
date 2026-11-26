import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { slackApi } from "../api/slack.api";

export const slackKeys = {
	status: () => ["integrations", "slack"] as const,
	deliveries: () => ["integrations", "slack", "deliveries"] as const,
};

export function useSlackStatus(enabled = true) {
	return useQuery({
		queryKey: slackKeys.status(),
		queryFn: () => slackApi.getStatus(),
		enabled,
	});
}

export function useSlackDeliveries(enabled = true) {
	return useInfiniteQuery({
		queryKey: slackKeys.deliveries(),
		queryFn: ({ pageParam }) => slackApi.getDeliveries(pageParam ?? undefined),
		initialPageParam: null as string | null,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
		enabled,
	});
}
