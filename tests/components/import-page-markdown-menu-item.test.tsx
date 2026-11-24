import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Page } from "@/entities/page/model/page.types";
import {
	ImportPageMarkdownMenuItem,
	useImportPageMarkdown,
} from "@/features/page/import-page-markdown/ui/import-page-markdown-menu-item";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";

const importMarkdown = vi.fn();
const push = vi.fn();

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/entities/page/api/page.api", () => ({
	pageApi: { importMarkdown: (...args: unknown[]) => importMarkdown(...args) },
}));

const page = { id: "page-1", title: "Parent", workspace_id: "ws" } as Page;

function ImportHarness({ onImported }: { onImported: () => void }) {
	const markdownImport = useImportPageMarkdown({ page, onImported });
	return (
		<DropdownMenu open>
			<DropdownMenuTrigger>open</DropdownMenuTrigger>
			{markdownImport.fileInput}
			<DropdownMenuContent>
				<ImportPageMarkdownMenuItem
					isImporting={markdownImport.isImporting}
					onPick={markdownImport.openPicker}
				/>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

const renderItem = () => {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const onImported = vi.fn();
	render(
		<QueryClientProvider client={queryClient}>
			<ImportHarness onImported={onImported} />
		</QueryClientProvider>,
	);
	return { invalidate, onImported };
};

const pickFile = () => {
	const file = new File(["# Plan"], "plan.md", { type: "text/markdown" });
	fireEvent.change(screen.getByLabelText("Markdown file"), {
		target: { files: [file] },
	});
	return file;
};

describe("ImportPageMarkdownMenuItem", () => {
	beforeEach(() => vi.clearAllMocks());

	it("uploads the picked file, refreshes the tree and opens the new page", async () => {
		importMarkdown.mockResolvedValue({
			pageId: "page-new",
			title: "Plan",
			blockCount: 2,
			warnings: [{ line: 3, message: 'Ảnh cục bộ "a.png" chưa được tải lên' }],
		});
		const { invalidate, onImported } = renderItem();

		const file = pickFile();

		await waitFor(() => expect(push).toHaveBeenCalledWith("/page/page-new"));
		expect(importMarkdown).toHaveBeenCalledWith("page-1", file);
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["pages", "workspace", "ws"] });
		expect(toast.success).toHaveBeenCalledWith("Imported Plan", {
			description: '1 warning: Ảnh cục bộ "a.png" chưa được tải lên',
		});
		expect(onImported).toHaveBeenCalled();
	});

	it("shows the server message and stays put when the import fails", async () => {
		importMarkdown.mockRejectedValue(
			new AxiosError("Bad Request", "400", undefined, undefined, {
				status: 400,
				statusText: "Bad Request",
				headers: {},
				config: { headers: new AxiosHeaders() },
				data: { message: "The file has more than 2000 blocks" },
			}),
		);
		const { onImported } = renderItem();

		pickFile();

		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith("The file has more than 2000 blocks"),
		);
		expect(push).not.toHaveBeenCalled();
		expect(onImported).not.toHaveBeenCalled();
		expect(screen.getByText("Import Markdown")).toBeTruthy();
	});
});
