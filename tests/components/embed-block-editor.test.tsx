import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { EmbedBlockEditor } from "@/widgets/page-block-renderer/ui/embed-block-editor";

const mutate = vi.fn();

vi.mock("@/entities/page-block/model/page-block.mutations", () => ({
	useUpdatePageBlock: () => ({ mutate }),
}));

const block = (type: PageBlockType, content: Record<string, unknown>) =>
	({ id: "b1", page_id: "p1", type, content, children: [] }) as unknown as PageBlockNode;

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
});
