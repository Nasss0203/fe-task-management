import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RecentPageVisit } from "@/entities/page/model/page.types";
import { RecentlyVisitedSection } from "@/widgets/workspace-home/ui/RecentlyVisitedSection";

const push = vi.fn();
let state: Record<string, unknown>;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/entities/page/model/page.queries", () => ({
	useRecentPageVisits: () => state,
}));

const visit = (id: string, title: string): RecentPageVisit =>
	({
		id,
		title,
		icon: null,
		workspace_id: "ws-1",
		visitedAt: new Date().toISOString(),
	}) as RecentPageVisit;

describe("RecentlyVisitedSection", () => {
	beforeEach(() => {
		push.mockReset();
	});

	it("lists visited pages in the order the API returns and opens one on click", async () => {
		state = {
			data: [visit("b", "Roadmap"), visit("a", "Notes")],
			isLoading: false,
			isError: false,
		};

		render(<RecentlyVisitedSection workspaceId='ws-1' />);

		const buttons = screen.getAllByRole("button");
		expect(buttons.map((button) => button.textContent)).toEqual([
			expect.stringContaining("Roadmap"),
			expect.stringContaining("Notes"),
		]);
		expect(buttons[0]).toHaveTextContent(/Visited/);

		await userEvent.click(buttons[0]);
		expect(push).toHaveBeenCalledWith("/page/b");
	});

	it("explains the empty state before any page was opened", () => {
		state = { data: [], isLoading: false, isError: false };

		render(<RecentlyVisitedSection workspaceId='ws-1' />);

		expect(
			screen.getByText("Pages you open will show up here."),
		).toBeInTheDocument();
	});

	it("shows an error message when the list cannot load", () => {
		state = { data: undefined, isLoading: false, isError: true };

		render(<RecentlyVisitedSection workspaceId='ws-1' />);

		expect(
			screen.getByText("Unable to load recently visited pages."),
		).toBeInTheDocument();
	});
});
