import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ActivityItem } from "@/entities/activity/model/activity.types";
import { RecentActivitySection } from "@/widgets/workspace-home/ui/RecentActivitySection";

const fetchNextPage = vi.fn();
const refetch = vi.fn();
let state: Record<string, unknown>;

vi.mock("@/entities/activity/model/activity.queries", () => ({
	useWorkspaceActivities: () => state,
}));

const activity = (overrides: Partial<ActivityItem>): ActivityItem => ({
	id: "a-1",
	workspaceId: "ws-1",
	pageId: "page-1",
	entityType: "PAGE",
	entityId: "page-1",
	actorId: "user-1",
	actor: { id: "user-1", username: "Lan" },
	action: "PAGE_CREATED",
	field: null,
	metadata: null,
	isSystem: false,
	createdAt: new Date().toISOString(),
	page: { id: "page-1", title: "Roadmap", icon: "🗺️" },
	...overrides,
});

const loaded = (items: ActivityItem[], hasNextPage = false) => ({
	data: { pages: [{ items, nextCursor: hasNextPage ? "next" : null }] },
	isPending: false,
	isError: false,
	refetch,
	hasNextPage,
	fetchNextPage,
	isFetchingNextPage: false,
});

describe("RecentActivitySection", () => {
	beforeEach(() => {
		fetchNextPage.mockReset();
		refetch.mockReset();
	});

	it("lists who changed which page with a link to it", () => {
		state = loaded([activity({})]);

		render(<RecentActivitySection workspaceId='ws-1' />);

		expect(screen.getByText("Lan")).toBeTruthy();
		expect(screen.getByRole("link", { name: /Roadmap/ })).toHaveAttribute("href", "/page/page-1");
	});

	it("loads more on Show more", async () => {
		state = loaded([activity({})], true);

		render(<RecentActivitySection workspaceId='ws-1' />);
		await userEvent.click(screen.getByRole("button", { name: "Show more" }));

		expect(fetchNextPage).toHaveBeenCalledTimes(1);
	});

	it("says when there is no activity", () => {
		state = loaded([]);

		render(<RecentActivitySection workspaceId='ws-1' />);

		expect(screen.getByText("No recent activity.")).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
	});

	it("offers to retry when loading fails", async () => {
		state = { ...loaded([]), data: undefined, isError: true };

		render(<RecentActivitySection workspaceId='ws-1' />);
		await userEvent.click(screen.getByRole("button", { name: "Try again" }));

		expect(refetch).toHaveBeenCalledTimes(1);
	});
});
