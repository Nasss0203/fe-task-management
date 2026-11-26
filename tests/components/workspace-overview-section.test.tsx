import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WorkspaceOverviewSection } from "@/widgets/workspace-home/ui/WorkspaceOverviewSection";

let state: Record<string, unknown>;

vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useWorkspaceOverview: () => state,
}));

describe("WorkspaceOverviewSection", () => {
	it("shows the four workspace counts", () => {
		state = {
			data: {
				workspaceId: "ws-1",
				metrics: { members: 4, pages: 12, databases: 3, updatedLast7Days: 5 },
			},
			isLoading: false,
			isError: false,
		};

		render(<WorkspaceOverviewSection workspaceId='ws-1' />);

		const values = Object.fromEntries(
			screen
				.getAllByRole("term")
				.map((term) => [term.textContent, term.nextElementSibling?.textContent]),
		);
		expect(values).toEqual({
			Pages: "12",
			Databases: "3",
			Members: "4",
			"Updated this week": "5",
		});
	});

	it("keeps the labels while the counts are loading", () => {
		state = { data: undefined, isLoading: true, isError: false };

		render(<WorkspaceOverviewSection workspaceId='ws-1' />);

		expect(screen.getByText("Pages")).toBeInTheDocument();
		expect(screen.queryByText("12")).not.toBeInTheDocument();
	});

	it("hides the section when the overview cannot be loaded", () => {
		state = { data: undefined, isLoading: false, isError: true };

		const { container } = render(<WorkspaceOverviewSection workspaceId='ws-1' />);

		expect(container).toBeEmptyDOMElement();
	});
});
