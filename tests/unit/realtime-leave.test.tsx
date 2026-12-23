import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { commentKeys } from "@/entities/comment/model/comment.queries";
import { useCommentsRealtime } from "@/entities/comment/model/comment.realtime";
import { databaseKeys } from "@/entities/database/model/database.queries";
import { useDatabaseRealtime } from "@/entities/database/model/database.realtime";
import { pageKeys } from "@/entities/page/model/page.queries";
import { usePageTreeRealtime } from "@/entities/page/model/page.realtime";
import { pageBlockKeys } from "@/entities/page-block/model/page-block.queries";
import { usePageBlocksRealtime } from "@/entities/page-block/model/page-block.realtime";
import { pageShareKeys } from "@/entities/page-share/model/page-share.queries";
import {
	usePageAccessRealtime,
	usePageShareInboxRealtime,
} from "@/entities/page-share/model/page-share.realtime";
import { teamspaceKeys } from "@/entities/teamspace/model/teamspace.queries";
import { useTeamspaceRealtime } from "@/entities/teamspace/model/teamspace.realtime";
import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import { useWorkspaceRealtime } from "@/entities/workspace/model/workspace.realtime";
import { workspaceMemberKeys } from "@/entities/workspace-member/model/workspace-member.queries";
import { REALTIME_STALE_MS } from "@/shared/realtime/realtime-stale-time";

const page = { type: "PAGE", id: "a" } as const;

const cases = [
	{
		name: "usePageBlocksRealtime",
		use: (id?: string) => usePageBlocksRealtime(id),
		stale: [pageBlockKeys.byPage("a")],
		kept: [pageBlockKeys.byPage("b")],
	},
	{
		name: "useCommentsRealtime",
		use: (id?: string) => useCommentsRealtime(id),
		stale: [commentKeys.target(page), commentKeys.blockCounts("a")],
		kept: [],
	},
	{
		name: "usePageAccessRealtime",
		use: (id?: string) => usePageAccessRealtime(id),
		stale: [
			pageKeys.detail("a"),
			pageShareKeys.access("a"),
			pageShareKeys.byPage("a"),
			pageShareKeys.setting("a"),
		],
		kept: [pageKeys.detail("b")],
	},
	{
		name: "useDatabaseRealtime",
		use: (id?: string) => useDatabaseRealtime(id ? { id, pageId: `page-${id}` } : undefined),
		stale: [
			databaseKeys.detail("a"),
			databaseKeys.views("a"),
			databaseKeys.viewDetail("a", "view"),
			databaseKeys.rows("a"),
		],
		kept: [databaseKeys.detail("b"), databaseKeys.rows("b")],
	},
	{
		name: "usePageTreeRealtime",
		use: (id?: string) => usePageTreeRealtime(id, "user"),
		stale: [pageKeys.byWorkspace("a"), pageKeys.favorites("a"), pageKeys.detail("page")],
		kept: [pageKeys.byWorkspace("b"), pageKeys.favorites("b")],
	},
	{
		name: "useWorkspaceRealtime",
		use: (id?: string) => useWorkspaceRealtime(id, "user"),
		stale: [workspaceKeys.access("a"), workspaceMemberKeys.people("a")],
		kept: [],
	},
	{
		name: "useTeamspaceRealtime",
		use: (id?: string) => useTeamspaceRealtime(id, "user"),
		stale: [teamspaceKeys.workspace("a"), pageKeys.byWorkspace("a")],
		kept: [pageKeys.byWorkspace("b")],
	},
	{
		name: "usePageShareInboxRealtime",
		use: (id?: string) => usePageShareInboxRealtime(id),
		stale: [pageShareKeys.sharedWithMe()],
		kept: [],
	},
];

function setup(use: (id?: string) => void, id: string | undefined, keys: readonly (readonly unknown[])[]) {
	const queryClient = new QueryClient();
	for (const key of keys) queryClient.setQueryData(key, "cached");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const view = renderHook(({ target }) => use(target), {
		wrapper,
		initialProps: { target: id },
	});
	const staleKeys = () => keys.filter((key) => queryClient.getQueryState(key)?.isInvalidated);
	return { queryClient, wrapper, staleKeys, ...view };
}

describe("leaving a realtime room", () => {
	it.each(cases)("$name marks only what the room kept fresh", ({ use, stale, kept }) => {
		const { staleKeys, unmount } = setup(use, "a", [...stale, ...kept]);
		expect(staleKeys()).toEqual([]);

		unmount();

		expect(staleKeys()).toEqual(stale);
	});

	it.each(cases)("$name marks the previous target when it changes", ({ use, stale, kept }) => {
		const { rerender, staleKeys } = setup(use, "a", [...stale, ...kept]);

		rerender({ target: "b" });

		expect(staleKeys()).toEqual(stale);
	});

	it.each(cases)("$name marks nothing when it never joined", ({ use, stale }) => {
		const { staleKeys, unmount } = setup(use, undefined, stale);

		unmount();

		expect(staleKeys()).toEqual([]);
	});

	it("reuses fresh data, then refetches once the page is opened again", async () => {
		const key = pageBlockKeys.byPage("a");
		const { queryClient, unmount, wrapper } = setup(usePageBlocksRealtime, "a", [key]);
		const queryFn = vi.fn().mockResolvedValue("new");
		const open = () =>
			renderHook(() => useQuery({ queryKey: key, queryFn, staleTime: REALTIME_STALE_MS }), { wrapper });

		open().unmount();
		expect(queryFn).not.toHaveBeenCalled();

		unmount();
		expect(queryFn).not.toHaveBeenCalled();

		const { result } = open();
		expect(result.current.data).toBe("cached");
		await waitFor(() => expect(result.current.data).toBe("new"));
		expect(queryFn).toHaveBeenCalledTimes(1);
		queryClient.clear();
	});
});
