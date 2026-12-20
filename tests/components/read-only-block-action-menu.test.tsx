import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { ReadOnlyBlockActionMenu } from "@/widgets/page-block-editor/ui/read-only-block-action-menu";

const block = (type: PageBlockType, text = "") =>
	({
		id: "block-1",
		page_id: "page-1",
		type,
		content: { text },
		children: [],
	}) as unknown as PageBlockNode;

const openMenu = async (node: PageBlockNode, onComment = vi.fn()) => {
	render(<ReadOnlyBlockActionMenu block={node} onComment={onComment} />);
	await userEvent.click(screen.getByRole("button", { name: "Block actions" }));
	return screen.getByRole("menu");
};

describe("ReadOnlyBlockActionMenu", () => {
	it("offers only actions that do not change the block", async () => {
		const menu = await openMenu(block(PageBlockType.TEXT));

		const labels = within(menu)
			.getAllByRole("menuitem")
			.map((item) => item.textContent);

		expect(labels).toEqual(["Copy link to block", "Comment"]);
	});

	it("copies a link to the block", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		const user = userEvent.setup();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText },
			configurable: true,
		});
		render(
			<ReadOnlyBlockActionMenu
				block={block(PageBlockType.TEXT)}
				onComment={vi.fn()}
			/>,
		);

		await user.click(screen.getByRole("button", { name: "Block actions" }));
		await user.click(screen.getByRole("menuitem", { name: "Copy link to block" }));

		expect(writeText).toHaveBeenCalledWith(
			`${window.location.origin}/page/page-1#block-block-1`,
		);
	});

	it("adds Copy code for a code block", async () => {
		const menu = await openMenu(block(PageBlockType.CODE, "const a = 1;"));

		expect(within(menu).getByRole("menuitem", { name: "Copy code" })).toBeTruthy();
	});
});
