import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { PageBlockList } from "@/widgets/page-block-editor/ui/page-block-list";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));

function attachmentBlock(
	id: string,
	type: PageBlockType,
	content: Record<string, unknown>,
): PageBlockNode {
	return {
		id,
		page_id: "page-1",
		parent_block_id: null,
		row_id: null,
		type,
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: 0,
		content,
		style_config: {},
		data_config: {},
		created_by: "me",
		is_open: true,
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
		deleted_at: null,
		deleted_by: null,
		children: [],
	};
}

const blocks = [
	attachmentBlock("video-block", PageBlockType.VIDEO, {
		attachmentId: "video-file",
		fileName: "demo.mp4",
	}),
	attachmentBlock("pdf-block", PageBlockType.FILE, {
		attachmentId: "pdf-file",
		fileName: "plan.pdf",
		mimeType: "application/pdf",
		size: 1024,
	}),
];

describe("PageBlockList read-only attachments", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		http.get.mockResolvedValue({ data: { data: { id: "page-1", workspace_id: "ws" } } });
		http.post.mockImplementation((url: string) =>
			Promise.resolve({
				data: {
					data: {
						downloadUrl: `https://files.test${url}`,
						expiresIn: 300,
					},
				},
			}),
		);
	});

	it("plays videos and opens PDFs on a page the member can only view", async () => {
		const { container } = renderWithClient(
			<PageBlockList pageId='page-1' canEdit={false} isLocked blocks={blocks} />,
		);

		await waitFor(() => {
			expect(container.querySelector("video")).toHaveAttribute(
				"src",
				"https://files.test/attachment/video-file/download-url",
			);
		});
		expect(await screen.findByRole("link", { name: "Open" })).toHaveAttribute(
			"href",
			"https://files.test/attachment/pdf-file/download-url",
		);
	});

	it("does not ask the signed-in API for files on a share link page", () => {
		renderWithClient(
			<PageBlockList pageId='page-1' canEdit={false} shareToken='token' blocks={blocks} />,
		);

		expect(screen.getByText("demo.mp4")).toBeInTheDocument();
		expect(http.post).not.toHaveBeenCalled();
	});
});
