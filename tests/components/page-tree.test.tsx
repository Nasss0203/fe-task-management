import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PageTreeBase, PageTreeNode } from "@/entities/page/lib/build-page-tree";
import { PageTree } from "@/entities/page/ui/page-tree";

type Node = PageTreeNode<PageTreeBase>;

const node = (id: string, children: Node[] = []): Node => ({
	id,
	parent_page_id: null,
	title: id,
	icon: null,
	children,
});

const tree = [node("root", [node("child", [node("grandchild")])]), node("other", [node("other-child")])];

const renderTree = (activePageId?: string) =>
	render(<PageTree pages={tree} activePageId={activePageId} onOpenPage={() => {}} />);

beforeEach(() => localStorage.clear());

describe("PageTree", () => {
	it("starts collapsed", () => {
		renderTree();

		expect(screen.getByText("root")).toBeInTheDocument();
		expect(screen.queryByText("child")).not.toBeInTheDocument();
	});

	it("opens the branches above the page being viewed, also after navigating", () => {
		const view = renderTree("grandchild");

		expect(screen.getByText("grandchild")).toBeInTheDocument();
		expect(screen.queryByText("other-child")).not.toBeInTheDocument();

		view.rerender(<PageTree pages={tree} activePageId='other-child' onOpenPage={() => {}} />);
		expect(screen.getByText("other-child")).toBeInTheDocument();
	});

	it("remembers a branch the user opened", async () => {
		const user = userEvent.setup();
		const view = renderTree();

		await user.click(screen.getAllByRole("button", { name: "Expand page" })[0]);
		expect(screen.getByText("child")).toBeInTheDocument();

		view.unmount();
		renderTree();
		expect(screen.getByText("child")).toBeInTheDocument();
	});

	it.each([
		["a collapsed page", [node("existing")]],
		["a page without children", []],
	])("shows the new child page after creating it inside %s", async (_, children) => {
		const user = userEvent.setup();
		const pages = (extra: Node[]) => [node("parent", [...children, ...extra])];
		const view = render(<PageTree pages={pages([])} onOpenPage={() => {}} onCreateChild={() => {}} />);

		await user.click(screen.getByRole("button", { name: "Create child page" }));
		view.rerender(<PageTree pages={pages([node("new-child")])} onOpenPage={() => {}} onCreateChild={() => {}} />);

		expect(screen.getByText("new-child")).toBeInTheDocument();
	});

	it("asks to prefetch a nested page when the pointer reaches its title", async () => {
		const user = userEvent.setup();
		const onOpenPage = vi.fn();
		const onPrefetchPage = vi.fn();
		render(
			<PageTree
				pages={tree}
				activePageId='child'
				onOpenPage={onOpenPage}
				onPrefetchPage={onPrefetchPage}
			/>,
		);

		await user.hover(screen.getByText("child"));

		expect(onPrefetchPage.mock.calls.map(([page]) => page.id)).toEqual(["child"]);
		expect(onOpenPage).not.toHaveBeenCalled();
	});

	it("shows the create button before the page actions", () => {
		render(
			<PageTree
				pages={[node("solo")]}
				onOpenPage={() => {}}
				onCreateChild={() => {}}
				renderActions={() => <button type='button'>More page actions</button>}
			/>,
		);

		const create = screen.getByRole("button", { name: "Create child page" });
		const more = screen.getByRole("button", { name: "More page actions" });

		expect(create.compareDocumentPosition(more) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});
});
