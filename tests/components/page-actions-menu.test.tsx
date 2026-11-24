import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Page } from "@/entities/page/model/page.types";
import { PageActionsMenu } from "@/features/page/page-actions/ui/page-actions-menu";

const { stubModule } = vi.hoisted(() => ({
	stubModule: (exportName: string, label: string) => async () => {
		const { DropdownMenuItem } = await import("@/shared/ui/dropdown-menu");
		return { [exportName]: () => <DropdownMenuItem>{label}</DropdownMenuItem> };
	},
}));

vi.mock("@/entities/page/model/page.mutations", () => ({
	useMovePageToTrash: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/features/page/favorite-page/ui/favorite-page-menu-item", stubModule("FavoritePageMenuItem", "Add to Favorites"));
vi.mock("@/features/page/duplicate-page/ui/duplicate-page-menu-item", stubModule("DuplicatePageMenuItem", "Duplicate"));
vi.mock("@/features/page/rename-page/ui/rename-page-menu", stubModule("RenamePageMenu", "Rename"));
vi.mock("@/features/page/move-page/ui/move-page-menu", stubModule("MovePageMenu", "Move to"));
vi.mock("@/features/page/save-as-template/ui/save-as-template-menu-item", stubModule("SaveAsTemplateMenuItem", "Save as template"));
vi.mock("@/features/page/export-page-markdown/ui/export-page-markdown-menu-item", stubModule("ExportPageMarkdownMenuItem", "Export Markdown"));
vi.mock("@/features/page/import-page-markdown/ui/import-page-markdown-menu-item", async () => ({
	...(await stubModule("ImportPageMarkdownMenuItem", "Import Markdown")()),
	useImportPageMarkdown: () => ({
		fileInput: <input type='file' aria-label='Markdown file' className='hidden' />,
		isImporting: false,
		openPicker: vi.fn(),
	}),
}));

const page = { id: "page-1", title: "Plan", workspace_id: "ws" } as Page;

const openMenu = async (onImportCsv?: (page: Page) => void, onOpenActivity?: () => void) => {
	render(
		<PageActionsMenu
			page={page}
			pages={[page]}
			teamspaces={[]}
			onImportCsv={onImportCsv}
			onOpenActivity={onOpenActivity}
		>
			<button type='button'>More</button>
		</PageActionsMenu>,
	);
	await userEvent.click(screen.getByRole("button", { name: "More" }));
	return screen.getByRole("menu");
};

describe("PageActionsMenu", () => {
	it("groups the actions and keeps Move to Trash last", async () => {
		const menu = await openMenu();

		const labels = within(menu)
			.getAllByRole("menuitem")
			.map((item) => item.textContent);

		expect(labels).toEqual([
			"Add to Favorites",
			"Copy link",
			"Open in new tab",
			"Duplicate",
			"Rename",
			"Move to",
			"Save as template",
			"Import / Export",
			"Move to Trash",
		]);
		expect(within(menu).queryByText("Page")).toBeNull();
		expect(within(menu).getAllByRole("separator")).toHaveLength(2);
	});

	it("shows the Markdown actions inside the Import / Export submenu", async () => {
		const menu = await openMenu();

		expect(within(menu).queryByText("Export Markdown")).toBeNull();

		await userEvent.click(within(menu).getByRole("menuitem", { name: "Import / Export" }));

		const submenu = (await screen.findAllByRole("menu")).find((item) => item !== menu);
		expect(submenu).toBeDefined();
		expect(
			within(submenu as HTMLElement)
				.getAllByRole("menuitem")
				.map((item) => item.textContent),
		).toEqual(["Export Markdown", "Import Markdown"]);
	});

	it("keeps the Markdown file input mounted after the menu closes", async () => {
		await openMenu();

		await userEvent.keyboard("{Escape}");

		expect(screen.queryByRole("menu")).toBeNull();
		expect(screen.getByLabelText("Markdown file")).toBeTruthy();
	});

	it("opens the page activity from the menu when the caller handles it", async () => {
		const onOpenActivity = vi.fn();
		const menu = await openMenu(undefined, onOpenActivity);

		await userEvent.click(within(menu).getByRole("menuitem", { name: "Activity" }));

		expect(onOpenActivity).toHaveBeenCalledTimes(1);
		expect(screen.queryByRole("menu")).toBeNull();
	});

	it("offers Import CSV only when the caller handles it", async () => {
		const onImportCsv = vi.fn();
		const menu = await openMenu(onImportCsv);

		await userEvent.click(within(menu).getByRole("menuitem", { name: "Import / Export" }));
		const submenu = (await screen.findAllByRole("menu")).find((item) => item !== menu);
		await userEvent.click(
			within(submenu as HTMLElement).getByRole("menuitem", { name: "Import CSV" }),
		);

		expect(onImportCsv).toHaveBeenCalledWith(page);
		expect(screen.queryByRole("menu")).toBeNull();
	});
});
