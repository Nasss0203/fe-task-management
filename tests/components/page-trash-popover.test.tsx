import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PageTrashPopover } from "@/features/page/trash/ui/page-trash-popover";

const access = vi.hoisted(() => ({ permissions: [] as string[] }));
const archived = vi.hoisted(() => ({
	teamspaces: [] as Array<{
		id: string;
		name: string;
		icon: string | null;
		updatedAt: string;
	}>,
}));
const restoreTeamspace = vi.hoisted(() => vi.fn());
const trash = vi.hoisted(() => ({
	pages: [] as Array<Record<string, unknown>>,
	databases: [] as Array<Record<string, unknown>>,
	workspacePages: [] as Array<Record<string, unknown>>,
}));

const oldNotes = {
	id: "page-1",
	title: "Old notes",
	icon: null,
	parent_page_id: null,
	teamspace_id: null,
	deletedAt: "2026-11-10T00:00:00.000Z",
	deletedBy: "user-an",
};

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/entities/teamspace/model/teamspace.queries", () => ({
	useArchivedTeamspaces: () => ({
		data: archived.teamspaces,
		isLoading: false,
	}),
	useTeamspaces: () => ({
		data: [{ id: "ts-sales", name: "Sales" }],
	}),
}));

vi.mock("@/entities/workspace-member/model/workspace-member.queries", () => ({
	useWorkspacePeople: () => ({
		data: [
			{ user_id: "user-an", full_name: "An", email: "an@example.test" },
			{ user_id: "user-binh", full_name: "Binh", email: "binh@example.test" },
		],
	}),
}));

vi.mock("@/entities/teamspace/model/teamspace.mutations", () => ({
	useRestoreTeamspace: () => ({ mutate: restoreTeamspace, isPending: false }),
}));

vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useWorkspaceAccess: () => ({ data: access }),
}));

vi.mock("@/entities/page/model/page.queries", () => ({
	useTrashPages: () => ({ data: trash.pages, isLoading: false }),
	useDeletedWorkspaceDatabases: () => ({
		data: trash.databases,
		isLoading: false,
	}),
	usePagesByWorkspace: () => ({ data: trash.workspacePages }),
}));

vi.mock("@/entities/page/model/page.mutations", () => {
	const mutation = () => ({ mutate: vi.fn(), isPending: false });
	return {
		useRestorePage: mutation,
		useRestoreDatabase: mutation,
		useDeletePagePermanently: mutation,
		useDeleteDatabasePermanently: mutation,
	};
});

async function openTrash() {
	render(
		<PageTrashPopover workspaceId='workspace'>
			<button type='button'>Trash</button>
		</PageTrashPopover>,
	);
	await userEvent.click(screen.getByRole("button", { name: "Trash" }));
	await screen.findByText("Old notes");
}

describe("PageTrashPopover", () => {
	beforeEach(() => {
		access.permissions = [];
		archived.teamspaces = [];
		trash.pages = [oldNotes];
		trash.databases = [];
		trash.workspacePages = [];
		restoreTeamspace.mockReset();
	});

	it("lets a member restore but not delete permanently", async () => {
		access.permissions = ["page.delete"];

		await openTrash();

		expect(screen.getByTitle("Restore")).toBeInTheDocument();
		expect(screen.queryByTitle("Delete permanently")).toBeNull();
		expect(
			screen.getByText(/Only workspace owners can delete them permanently/),
		).toBeInTheDocument();
	});

	it("shows permanent delete to the owner", async () => {
		access.permissions = ["page.delete", "page.permanent_delete"];

		await openTrash();

		expect(screen.getByTitle("Delete permanently")).toBeInTheDocument();
	});

	it("lists an archived teamspace and restores it without permanent delete", async () => {
		access.permissions = ["page.delete", "page.permanent_delete"];
		archived.teamspaces = [
			{
				id: "ts-1",
				name: "Finance",
				icon: null,
				updatedAt: "2026-11-13T08:45:13.844Z",
			},
		];

		await openTrash();

		const row = screen.getByText("Finance").closest("[class*='group/trash']");
		expect(row).not.toBeNull();
		const scoped = within(row as HTMLElement);
		expect(scoped.getByText(/Teamspace · Deleted Nov 13, 2026/)).toBeInTheDocument();
		expect(scoped.queryByTitle("Delete permanently")).toBeNull();

		await userEvent.click(scoped.getByTitle("Restore"));

		expect(restoreTeamspace).toHaveBeenCalledWith("ts-1", expect.any(Object));
	});

	describe("filters", () => {
		const chooseFilter = async (filter: RegExp, option: string) => {
			await userEvent.click(screen.getByRole("button", { name: filter }));
			await userEvent.click(
				await screen.findByRole("menuitemradio", { name: option }),
			);
		};

		const titles = () =>
			["Old notes", "Sales plan", "Binh draft", "Budget"].filter((title) =>
				screen.queryByText(title),
			);

		beforeEach(() => {
			trash.pages = [
				oldNotes,
				{
					...oldNotes,
					id: "page-2",
					title: "Sales plan",
					teamspace_id: "ts-sales",
					deletedBy: "user-an",
				},
				{
					...oldNotes,
					id: "page-3",
					title: "Binh draft",
					parent_page_id: "page-parent",
					deletedBy: "user-binh",
				},
			];
			trash.databases = [
				{
					id: "db-1",
					pageId: "page-sales-home",
					name: "Budget",
					deletedAt: "2026-11-09T00:00:00.000Z",
				},
			];
			trash.workspacePages = [
				{ id: "page-sales-home", title: "Sales home", teamspace_id: "ts-sales" },
			];
		});

		it("filters by who deleted the item", async () => {
			await openTrash();

			await chooseFilter(/^Deleted by/, "Binh");

			expect(titles()).toEqual(["Binh draft"]);
		});

		it("combines place and teamspace", async () => {
			await openTrash();

			await chooseFilter(/^Teamspaces:/, "Sales");
			expect(titles()).toEqual(["Sales plan", "Budget"]);

			await chooseFilter(/^In:/, "Teamspace");
			expect(titles()).toEqual(["Sales plan"]);
		});

		it("applies a filter together with the search box", async () => {
			await openTrash();

			await chooseFilter(/^Teamspaces:/, "Sales");
			await userEvent.type(screen.getByRole("textbox"), "zz");

			expect(titles()).toEqual([]);
			expect(screen.getByText("Nothing in Trash")).toBeInTheDocument();
		});

		it("shows everything again when All is chosen", async () => {
			await openTrash();

			for (const name of ["Deleted by: All", "In: All", "Teamspaces: All"]) {
				expect(screen.getByRole("button", { name })).toBeInTheDocument();
			}

			await chooseFilter(/^In:/, "Inside another page");
			expect(
				screen.getByRole("button", { name: "In: Inside another page" }),
			).toBeInTheDocument();
			expect(titles()).toEqual(["Binh draft", "Budget"]);

			await chooseFilter(/^In:/, "All");
			expect(screen.getByRole("button", { name: "In: All" })).toBeInTheDocument();
			expect(titles()).toEqual(["Old notes", "Sales plan", "Binh draft", "Budget"]);
		});
	});
});
