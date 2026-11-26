import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { EmbedBlockEditor } from "@/widgets/page-block-renderer/ui/embed-block-editor";

const mutate = vi.fn();

vi.mock("@/entities/page-block/model/page-block.mutations", () => ({
	useUpdatePageBlock: () => ({ mutate }),
}));

const block = (
	type: PageBlockType,
	content: Record<string, unknown>,
	style_config: Record<string, unknown> | null = null,
) =>
	({ id: "b1", page_id: "p1", type, content, style_config, children: [] }) as unknown as PageBlockNode;

const spotify = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";

describe("EmbedBlockEditor", () => {
	beforeEach(() => mutate.mockClear());

	it("saves a Figma link as a generic EMBED block", () => {
		render(<EmbedBlockEditor block={block(PageBlockType.EMBED, {})} />);

		fireEvent.change(screen.getByLabelText("Embed link"), {
			target: { value: "https://www.figma.com/design/abc123/x" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Embed" }));

		expect(mutate).toHaveBeenCalledWith({
			blockId: "b1",
			pageId: "p1",
			type: PageBlockType.EMBED,
			content: { url: "https://www.figma.com/design/abc123/x" },
		});
	});

	it("still shows a legacy TWEET block", () => {
		const { container } = render(
			<EmbedBlockEditor block={block(PageBlockType.TWEET, { url: "https://x.com/jack/status/20" })} />,
		);

		expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
			"https://platform.twitter.com/embed/Tweet.html?id=20",
		);
	});

	it("saves the chosen width with the current display settings", () => {
		render(
			<EmbedBlockEditor
				block={block(PageBlockType.EMBED, { url: spotify }, { aspect: "16:9" })}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Display" }));
		fireEvent.click(screen.getByRole("button", { name: "50%" }));

		expect(mutate).toHaveBeenCalledWith({
			blockId: "b1",
			pageId: "p1",
			styleConfig: { aspect: "16:9", width: 50 },
		});
	});

	it("applies width, align and custom height to the frame", () => {
		const { container } = render(
			<EmbedBlockEditor
				block={block(
					PageBlockType.EMBED,
					{ url: spotify },
					{ width: 75, align: "center", aspect: "custom", height: 600 },
				)}
			/>,
		);

		const frame = screen.getByTestId("embed-frame");
		expect(frame.style.width).toBe("75%");
		expect(frame.className).toContain("mx-auto");
		expect(container.querySelector("iframe")?.getAttribute("height")).toBe("600");
	});

	it("saves the caption on blur and keeps it when the link changes", () => {
		render(<EmbedBlockEditor block={block(PageBlockType.EMBED, { url: spotify, caption: "Old" })} />);

		const caption = screen.getByLabelText("Embed caption");
		fireEvent.change(caption, { target: { value: "Team playlist" } });
		fireEvent.blur(caption);

		expect(mutate).toHaveBeenLastCalledWith({
			blockId: "b1",
			pageId: "p1",
			content: { url: spotify, caption: "Team playlist" },
		});

		fireEvent.click(screen.getByRole("button", { name: "Change link" }));
		fireEvent.change(screen.getByLabelText("Embed link"), {
			target: { value: "https://www.figma.com/design/abc123/x" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Embed" }));

		expect(mutate).toHaveBeenLastCalledWith({
			blockId: "b1",
			pageId: "p1",
			type: PageBlockType.EMBED,
			content: { url: "https://www.figma.com/design/abc123/x", caption: "Old" },
		});
	});
});
