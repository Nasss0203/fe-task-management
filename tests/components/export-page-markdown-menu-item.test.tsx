import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Page } from "@/entities/page/model/page.types";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { ExportPageMarkdownMenuItem } from "@/features/page/export-page-markdown/ui/export-page-markdown-menu-item";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";

const getByPage = vi.fn();
const getById = vi.fn();
const mentionTitles = vi.fn();

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/entities/page-block/api/page-block.api", () => ({
	pageBlockApi: { getByPage: (...args: unknown[]) => getByPage(...args) },
}));
vi.mock("@/entities/page/api/page.api", () => ({
	pageApi: { mentionTitles: (...args: unknown[]) => mentionTitles(...args) },
}));
vi.mock("@/entities/database/api/database.api", () => ({
	databaseApi: { getById: (...args: unknown[]) => getById(...args) },
}));

const page = { id: "page-1", title: "Kế hoạch: Q4", workspace_id: "ws" } as Page;

const block = (id: string, type: PageBlockType, content: unknown, dataConfig: unknown = null) => ({
	id,
	page_id: "page-1",
	parent_block_id: null,
	type,
	title: null,
	order_index: Number(id.slice(1)),
	content,
	style_config: null,
	data_config: dataConfig,
});

const renderItem = (onExported = vi.fn()) => {
	render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
			<DropdownMenu open>
				<DropdownMenuTrigger>open</DropdownMenuTrigger>
				<DropdownMenuContent>
					<ExportPageMarkdownMenuItem page={page} onExported={onExported} />
				</DropdownMenuContent>
			</DropdownMenu>
		</QueryClientProvider>,
	);
	return onExported;
};

describe("ExportPageMarkdownMenuItem", () => {
	let blobs: Blob[];
	let fileNames: string[];

	beforeEach(() => {
		blobs = [];
		fileNames = [];
		getByPage.mockReset();
		getById.mockReset();
		mentionTitles.mockReset();
		URL.createObjectURL = vi.fn((blob: Blob) => {
			blobs.push(blob);
			return "blob:md";
		});
		URL.revokeObjectURL = vi.fn();
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			fileNames.push(this.download);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("loads the page blocks and database names, then downloads the markdown", async () => {
		getByPage.mockResolvedValue([
			block("b1", PageBlockType.TEXT, { text: "Xin chào" }),
			block("b2", PageBlockType.DATABASE_VIEW, null, { database_id: "db1", view_id: "v1" }),
		]);
		getById.mockResolvedValue({ id: "db1", name: "Release Tasks" });
		const onExported = renderItem();

		fireEvent.click(screen.getByRole("menuitem", { name: "Export Markdown" }));

		await waitFor(() => expect(onExported).toHaveBeenCalled());
		expect(getByPage.mock.calls[0][0]).toBe("page-1");
		expect(fileNames).toEqual(["Kế hoạch Q4.md"]);
		expect(blobs[0].type).toBe("text/markdown;charset=utf-8");
		expect(await blobs[0].text()).toBe(
			"# Kế hoạch: Q4\n\nXin chào\n\n**Release Tasks** (database: xuất riêng bằng Export CSV)\n",
		);
	});

	it("writes the current title of mentioned pages", async () => {
		const mentioned = "33333333-3333-3333-3333-333333333333";
		getByPage.mockResolvedValue([
			block("b1", PageBlockType.TEXT, { text: `Xem @[page](page:${mentioned})` }),
		]);
		mentionTitles.mockResolvedValue({
			[mentioned]: { pageId: mentioned, title: "Roadmap 2026", icon: null },
		});
		const onExported = renderItem();

		fireEvent.click(screen.getByRole("menuitem", { name: "Export Markdown" }));

		await waitFor(() => expect(onExported).toHaveBeenCalled());
		expect(mentionTitles.mock.calls[0].slice(0, 2)).toEqual(["ws", [mentioned]]);
		expect(await blobs[0].text()).toContain(
			`Xem [Roadmap 2026](${window.location.origin}/page/${mentioned})`,
		);
	});

	it("still exports when a database cannot be read", async () => {
		getByPage.mockResolvedValue([
			block("b1", PageBlockType.DATABASE_VIEW, null, { database_id: "db1", view_id: "v1" }),
		]);
		getById.mockRejectedValue(new Error("403"));
		const onExported = renderItem();

		fireEvent.click(screen.getByRole("menuitem", { name: "Export Markdown" }));

		await waitFor(() => expect(onExported).toHaveBeenCalled());
		expect(await blobs[0].text()).toContain("**Database** (database: xuất riêng bằng Export CSV)");
	});

	it("shows an error and downloads nothing when the blocks fail to load", async () => {
		getByPage.mockRejectedValue(new Error("network"));
		const onExported = renderItem();

		fireEvent.click(screen.getByRole("menuitem", { name: "Export Markdown" }));

		await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't export this page"));
		expect(onExported).not.toHaveBeenCalled();
		expect(fileNames).toEqual([]);
	});
});
