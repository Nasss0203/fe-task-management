import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { publicSiteApi } from "@/entities/public-site/api/public-site.api";
import type { PublicPageBlock } from "@/entities/public-site/model/public-site.types";
import { PublicPageBlockList } from "@/widgets/public-page/ui/PublicPageBlockList";

vi.mock("@/shared/ui/mermaid-diagram", () => ({
	MermaidDiagram: ({ code }: { code: string }) => <pre data-testid='mermaid'>{code}</pre>,
}));

function block(id: string, order: number, type: PageBlockType, content: Record<string, unknown>, style_config: Record<string, unknown> | null = null) {
	return { id, type, content, style_config, order_index: order, parent_block_id: null, data_config: null, is_open: false } as unknown as PublicPageBlock;
}

describe("public page new block types", () => {
	it("marks empty block placeholders so the public list hides them", () => {
		render(
			<QueryClientProvider client={new QueryClient()}>
				<PublicPageBlockList
					subdomain="docs"
					path="/about"
					blocks={[
						block("t", 0, PageBlockType.TEXT, { text: "" }),
						block("v", 1, PageBlockType.VIDEO, {}),
						block("f", 2, PageBlockType.FILE, {}),
						block("k", 3, PageBlockType.TEXT, { text: "Kept" }),
					]}
				/>
			</QueryClientProvider>,
		);

		expect(screen.getByTestId("public-block-list")).toHaveClass("[&_[data-empty-placeholder]]:hidden");
		expect(screen.getByText("Empty text")).toHaveAttribute("data-empty-placeholder");
		expect(screen.getByText("No video").closest("[data-empty-placeholder]")).not.toBeNull();
		expect(screen.getByText("No file").closest("[data-empty-placeholder]")).not.toBeNull();
		expect(screen.getByText("Kept").closest("[data-empty-placeholder]")).toBeNull();
	});

	it("numbers consecutive numbered list items and restarts after another block", () => {
		render(
			<PublicPageBlockList
				subdomain="docs"
				path="/about"
				blocks={[
					block("a", 0, PageBlockType.NUMBERED_LIST, { text: "First" }),
					block("b", 1, PageBlockType.NUMBERED_LIST, { text: "Second" }),
					block("c", 2, PageBlockType.BULLETED_LIST, { text: "Bullet" }),
					block("d", 3, PageBlockType.NUMBERED_LIST, { text: "Again" }),
				]}
			/>,
		);

		const markers = screen.getAllByText(/^(\d+\.|•)$/).map((node) => node.textContent);
		expect(markers).toEqual(["1.", "2.", "•", "1."]);
	});

	it("lists headings in a table of contents that link to their anchors", () => {
		render(
			<PublicPageBlockList
				subdomain="docs"
				path="/about"
				blocks={[
					block("toc", 0, PageBlockType.TABLE_OF_CONTENTS, {}),
					block("h1", 1, PageBlockType.HEADER, { text: "Intro" }, { level: 1 }),
					block("h2", 2, PageBlockType.HEADER, { text: "Setup" }, { level: 2 }),
					block("h3", 3, PageBlockType.HEADER, { text: "" }, { level: 3 }),
				]}
			/>,
		);

		const nav = screen.getByRole("navigation", { name: "Table of contents" });
		const links = Array.from(nav.querySelectorAll("a"));

		expect(links.map((link) => link.textContent)).toEqual(["Intro", "Setup"]);
		expect(links[1]).toHaveAttribute("href", "#block-h2");
		expect(links[1].closest("li")).toHaveClass("pl-4");
		expect(screen.getByRole("heading", { name: "Setup" })).toHaveAttribute("id", "block-h2");
	});

	it("renders callout tone, sandboxed embeds and mermaid source", () => {
		const { container } = render(
			<PublicPageBlockList
				subdomain="docs"
				path="/about"
				blocks={[
					block("a", 0, PageBlockType.CALLOUT, { text: "Careful", icon: "⚠️" }, { tone: "warning" }),
					block("b", 1, PageBlockType.TWEET, { url: "https://x.com/jack/status/20" }),
					block("c", 2, PageBlockType.EMBED, { url: "https://evil.example.com/x" }),
					block("d", 3, PageBlockType.MERMAID, { text: "graph TD; A-->B" }),
				]}
			/>,
		);

		expect(screen.getByText("Careful").closest("div")).toHaveClass("bg-[#fbf3db]");
		const frames = container.querySelectorAll("iframe");
		expect(frames).toHaveLength(1);
		expect(frames[0]).toHaveAttribute("src", "https://platform.twitter.com/embed/Tweet.html?id=20");
		expect(frames[0].getAttribute("sandbox")).toContain("allow-scripts");
		expect(screen.getByText("This embed link is not supported.")).toBeInTheDocument();
		expect(screen.getByTestId("mermaid")).toHaveTextContent("graph TD; A-->B");
	});

	it("plays uploaded videos and links uploaded files through the public site URL", async () => {
		const createUrl = vi
			.spyOn(publicSiteApi, "createAttachmentDownloadUrl")
			.mockImplementation(async (_subdomain, _path, attachmentId) => ({
				downloadUrl: `https://storage.test/${attachmentId}`,
				expiresIn: 300,
			}));
		const { container } = render(
			<QueryClientProvider client={new QueryClient()}>
				<PublicPageBlockList
					subdomain="docs"
					path="/about"
					blocks={[
						block("v", 0, PageBlockType.VIDEO, { attachmentId: "att-video", fileName: "clip.mp4" }),
						block("f", 1, PageBlockType.FILE, { attachmentId: "att-pdf", fileName: "guide.pdf", mimeType: "application/pdf" }),
					]}
				/>
			</QueryClientProvider>,
		);

		expect(await screen.findByRole("link", { name: "Open" })).toHaveAttribute("href", "https://storage.test/att-pdf");
		expect(container.querySelector("video")).toHaveAttribute("src", "https://storage.test/att-video");
		expect(container.querySelector("iframe[title='guide.pdf']")).toHaveAttribute("src", "https://storage.test/att-pdf#view=FitH");
		expect(createUrl).toHaveBeenCalledWith("docs", "/about", "att-video");
		vi.restoreAllMocks();
	});
});
