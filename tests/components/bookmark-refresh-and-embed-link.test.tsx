import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import {
	ReadOnlyBookmarkBlock,
	ReadOnlyEmbedBlock,
} from "@/entities/page-block/ui/read-only-block-content";
import { BookmarkBlockEditor } from "@/widgets/page-block-renderer/ui/bookmark-block-editor";
import { EmbedBlockEditor } from "@/widgets/page-block-renderer/ui/embed-block-editor";

const mutate = vi.fn();
const resolveMetadata = vi.fn();
const toastError = vi.fn();

vi.mock("@/entities/page-block/model/page-block.mutations", () => ({
	useUpdatePageBlock: () => ({ mutate, isPending: false }),
	useResolveBookmarkMetadata: () => ({ mutateAsync: resolveMetadata, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { error: (message: string) => toastError(message) } }));

const saved = {
	url: "https://example.com/post",
	title: "Old title",
	description: "Old description",
	siteName: "Example",
	faviconUrl: "https://example.com/favicon.ico",
	imageUrl: "https://example.com/cover.png",
};

const block = (type: PageBlockType, content: Record<string, unknown>) =>
	({
		id: "b1",
		page_id: "p1",
		type,
		content,
		style_config: null,
		children: [],
	}) as unknown as PageBlockNode;

describe("Bookmark refresh", () => {
	beforeEach(() => {
		mutate.mockClear();
		resolveMetadata.mockReset();
		toastError.mockClear();
	});

	it("fetches the link again and saves the new preview", async () => {
		resolveMetadata.mockResolvedValue({
			url: "https://example.com/post-final",
			title: "New title",
			description: null,
			siteName: "Example Blog",
			faviconUrl: null,
			imageUrl: "https://example.com/new.png",
		});
		render(<BookmarkBlockEditor block={block(PageBlockType.BOOKMARK, saved)} />);

		await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

		expect(resolveMetadata).toHaveBeenCalledWith("https://example.com/post");
		expect(mutate).toHaveBeenCalledWith({
			blockId: "b1",
			pageId: "p1",
			content: {
				url: "https://example.com/post-final",
				title: "New title",
				description: "",
				siteName: "Example Blog",
				faviconUrl: null,
				imageUrl: "https://example.com/new.png",
			},
		});
		expect(screen.getByText("New title")).toBeInTheDocument();
	});

	it("keeps the old preview and reports the error when the site cannot be read", async () => {
		resolveMetadata.mockRejectedValue(new Error("Website returned status 403"));
		render(<BookmarkBlockEditor block={block(PageBlockType.BOOKMARK, saved)} />);

		await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

		expect(mutate).not.toHaveBeenCalled();
		expect(toastError).toHaveBeenCalledWith("Unable to refresh link preview.");
		expect(screen.getByText("Old title")).toBeInTheDocument();
	});

	it("has no Refresh button when editing through a share link", () => {
		render(
			<BookmarkBlockEditor block={block(PageBlockType.BOOKMARK, saved)} shareToken='token' />,
		);

		expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
	});

	it("drops a broken preview image and falls back to the bookmark icon for a broken favicon", () => {
		const { container } = render(
			<BookmarkBlockEditor block={block(PageBlockType.BOOKMARK, saved)} />,
		);

		container.querySelectorAll("img").forEach((image) => fireEvent.error(image));

		expect(container.querySelector("img")).toBeNull();
		expect(container.querySelector(".border-l")).toBeNull();
		expect(container.querySelector("svg.lucide-bookmark")).not.toBeNull();
	});

	it("drops a broken preview image on read-only pages too", () => {
		const { container } = render(
			<ReadOnlyBookmarkBlock block={block(PageBlockType.BOOKMARK, saved)} />,
		);

		fireEvent.error(container.querySelector("img")!);

		expect(container.querySelector("img")).toBeNull();
		expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
	});
});

describe("Embed open link", () => {
	const figma = "https://www.figma.com/design/abc123/x";

	it("links to the original page under the embed while editing", () => {
		render(<EmbedBlockEditor block={block(PageBlockType.EMBED, { url: figma })} />);

		const link = screen.getByRole("link", { name: "Open in Figma" });
		expect(link).toHaveAttribute("href", figma);
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("links to the original page on read-only pages", () => {
		render(
			<ReadOnlyEmbedBlock
				block={block(PageBlockType.EMBED, {
					url: "https://www.loom.com/share/0123456789abcdef0123456789abcdef",
				})}
			/>,
		);

		expect(screen.getByRole("link", { name: "Open in Loom" })).toBeInTheDocument();
	});
});
