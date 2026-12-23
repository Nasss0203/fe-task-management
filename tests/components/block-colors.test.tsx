import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType, type PageBlock } from "@/entities/page-block/model/page-block.types";
import type { TemplateBlock } from "@/entities/template/model/template.types";
import { TemplateSnapshotRenderer } from "@/features/template-preview";
import { PageBlockList } from "@/widgets/page-block-editor/ui/page-block-list";
import { ReadOnlyPageBlockRenderer } from "@/widgets/page-block/ui/read-only-page-block-renderer";
import { makePageBlock } from "../utils/page-block-fixture";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));
vi.mock("@/widgets/database-view/ui/database-view-block", () => ({
	DatabaseViewBlock: () => <div data-testid='database' />,
}));

const { CALLOUT, COLUMN, COLUMN_LIST, DATABASE_VIEW, HEADER, SECTION, TEXT, TOGGLE } = PageBlockType;

beforeEach(() => {
	vi.resetAllMocks();
	vi.stubGlobal("ResizeObserver", class {
		observe() {}
		unobserve() {}
		disconnect() {}
	});
	Element.prototype.scrollIntoView = vi.fn();
	http.get.mockResolvedValue({ data: { data: [] } });
	http.post.mockImplementation(async (_url: string, body: Partial<PageBlock>) => ({ data: { data: makePageBlock({ ...body, id: "created" }) } }));
	http.patch.mockImplementation(async (_url: string, body: Partial<PageBlock>) => ({ data: { data: makePageBlock(body) } }));
});

function renderEditor(...blocks: Partial<PageBlock>[]) {
	return renderWithClient(
		<PageBlockList pageId='page-1' blocks={buildPageBlockTree(blocks.map((block) => makePageBlock(block)))} canEdit />,
	);
}

function renderReadOnly(...blocks: Partial<PageBlock>[]) {
	return renderWithClient(
		<>
			{buildPageBlockTree(blocks.map((block) => makePageBlock(block))).map((block) => (
				<ReadOnlyPageBlockRenderer key={block.id} block={block} disableDatabaseView />
			))}
		</>,
	);
}

function renderTemplate(...blocks: Partial<PageBlock>[]) {
	return render(<TemplateSnapshotRenderer blocks={blocks.map((block) => makePageBlock(block)) as unknown as TemplateBlock[]} />);
}

function colored(container: HTMLElement) {
	return Array.from(container.querySelectorAll<HTMLElement>("[style*='--block-']")).map((element) => element.getAttribute("style"));
}

async function openColorMenu(index = 0) {
	const user = userEvent.setup();
	await user.click(screen.getAllByRole("button", { name: "Block actions" })[index]);
	await user.click(await screen.findByRole("option", { name: "Color" }));
	return {
		pick: async (group: string, color: string) =>
			user.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: color })),
	};
}

function lastPatch() {
	return http.patch.mock.calls.at(-1)?.[1] as Partial<PageBlock>;
}

describe("block colors on screen", () => {
	it("shows the same colors in the editor, the read-only page and the template preview", () => {
		const block = { type: TEXT, style_config: { text_color: "purple", background_color: "green" } };
		const results = [renderEditor, renderReadOnly, renderTemplate].map((show) => {
			const { container, unmount } = show(block);
			const styles = colored(container);
			unmount();
			return styles;
		});
		expect(results[0]).toHaveLength(1);
		expect(results[0][0]).toContain("var(--block-text-purple)");
		expect(results[0][0]).toContain("var(--block-bg-green)");
		expect(results[1]).toEqual(results[0]);
		expect(results[2]).toEqual(results[0]);
	});

	it("tints what sits inside a colored database, with the same room in the editor and on a read-only page", () => {
		const block = { type: DATABASE_VIEW, content: null, data_config: { database_id: "db-1", view_id: "view-1" }, style_config: { background_color: "green" } };
		const results = [renderEditor, renderReadOnly].map((show) => {
			const { container, unmount } = show(block);
			const frame = container.querySelector<HTMLElement>("[style*='--block-bg-green']");
			const result = { style: frame?.getAttribute("style"), roomy: frame?.classList.contains("px-4") && frame.classList.contains("py-3") };
			unmount();
			return result;
		});
		expect(results[0].style).toContain("--sidebar-accent: color-mix(");
		expect(results[0].style).toContain("--card: var(--block-bg-green)");
		expect(results[0].roomy).toBe(true);
		expect(results[1]).toEqual(results[0]);
	});

	it("shows a custom background the same way everywhere, down to the text of the blocks inside", () => {
		const blocks: Partial<PageBlock>[] = [
			{ id: "s1", type: SECTION, content: {}, style_config: { background_color: "#1a3a2a" }, is_open: true },
			{ id: "c1", parent_block_id: "s1", content: { text: "Inside [it](color:#ffee00)" } },
		];
		for (const show of [renderEditor, renderReadOnly, renderTemplate]) {
			const { container, unmount } = show(...blocks);
			const frame = container.querySelector<HTMLElement>("[style*='#1a3a2a'].dark");
			expect(frame?.style.getPropertyValue("--foreground")).toBe("#ffffff");
			expect(frame).toContainElement(screen.getByText("it"));
			unmount();
		}
	});

	it("leaves a block without a valid color untouched", () => {
		for (const show of [renderEditor, renderReadOnly, renderTemplate]) {
			const { container, unmount } = show({ style_config: { text_color: "violet" } }, { id: "b2", style_config: null });
			expect(colored(container)).toEqual([]);
			unmount();
		}
	});

	it("keeps the tone of an older section and lets a background replace it", () => {
		const { container, rerender } = render(<div />);
		const section = (style_config: Record<string, unknown>) => (
			<ReadOnlyPageBlockRenderer block={{ ...makePageBlock({ type: SECTION, content: { title: "Plan" }, style_config, is_open: true }), children: [] }} />
		);
		rerender(section({ tone: "info" }));
		expect(screen.getByRole("region", { name: "Plan" })).toHaveClass("bg-accent-soft", "border");
		rerender(section({ tone: "info", background_color: "blue" }));
		expect(screen.getByRole("region", { name: "Plan" })).not.toHaveClass("bg-accent-soft");
		expect(screen.getByRole("region", { name: "Plan" })).not.toHaveClass("border");
		expect(colored(container)).toHaveLength(1);
	});

	it.each([
		["read-only page", renderReadOnly],
		["template preview", renderTemplate],
	])("hides the title row of an open, untitled section on the %s", (_name, show) => {
		show(
			{ id: "s1", type: SECTION, content: {}, style_config: { background_color: "green" }, is_open: true },
			{ id: "c1", parent_block_id: "s1", content: { text: "Inside the region" } },
			{ id: "s2", type: SECTION, content: {}, style_config: { background_color: "blue" }, is_open: false, order_index: 1 },
			{ id: "c2", parent_block_id: "s2", content: { text: "Still collapsed" } },
		);
		expect(screen.getByText("Inside the region")).toBeInTheDocument();
		expect(screen.queryByText("Still collapsed")).toBeNull();
		expect(screen.getAllByText("Untitled section")).toHaveLength(1);
	});

	it("renders regions side by side in a template, each with its own color", () => {
		const { container } = renderTemplate(
			{ id: "row", type: COLUMN_LIST, content: null },
			{ id: "left", type: COLUMN, parent_block_id: "row", content: null, style_config: { width_ratio: 0.3 } },
			{ id: "right", type: COLUMN, parent_block_id: "row", content: null, style_config: { width_ratio: 0.7 }, order_index: 1 },
			{ id: "menu", type: SECTION, parent_block_id: "left", content: {}, style_config: { background_color: "blue" }, is_open: true },
			{ id: "main", type: SECTION, parent_block_id: "right", content: {}, style_config: { background_color: "gray" }, is_open: true },
			{ id: "a", parent_block_id: "menu", content: { text: "Menu" } },
			{ id: "b", parent_block_id: "main", content: { text: "Main" } },
		);
		expect(screen.queryByText(/not supported|unsupported/i)).toBeNull();
		expect(screen.getByText("Menu").closest("[style*='--block-bg']")?.getAttribute("style")).toContain("--block-bg-blue");
		expect(screen.getByText("Main").closest("[style*='--block-bg']")?.getAttribute("style")).toContain("--block-bg-gray");
		expect(colored(container)).toHaveLength(2);
	});
});

describe("changing block colors", () => {
	it("keeps the heading level when the text color changes", async () => {
		renderEditor({ type: HEADER, content: { text: "Platforms" }, style_config: { level: 2 } });
		const menu = await openColorMenu();
		expect(screen.getAllByRole("button", { name: "Default", pressed: true })).toHaveLength(2);
		await menu.pick("Text color", "Green");
		await waitFor(() => expect(http.patch).toHaveBeenCalled());
		expect(lastPatch().style_config).toEqual({ level: 2, text_color: "green" });
		expect(screen.queryByRole("group", { name: "Text color" })).toBeNull();
	});

	it("marks the current color and removes it with Default", async () => {
		renderEditor({ style_config: { text_color: "red", background_color: "yellow" } });
		const menu = await openColorMenu();
		expect(screen.getAllByRole("button", { pressed: true }).map((button) => button.textContent)).toEqual(["ARed", "AYellow"]);
		await menu.pick("Background color", "Default");
		await waitFor(() => expect(lastPatch()?.style_config).toEqual({ text_color: "red" }));
	});

	it("applies a typed hex color and removes it with Default", async () => {
		const user = userEvent.setup();
		renderEditor({ type: HEADER, content: { text: "Platforms" }, style_config: { level: 2, background_color: "#112233" } });
		const menu = await openColorMenu();
		const background = within(screen.getByRole("group", { name: "Background color" }));
		const input = background.getByRole("textbox", { name: "Custom color" });
		const apply = background.getByRole("button", { name: "Apply" });
		expect(input).toHaveValue("#112233");
		expect(apply).toBeDisabled();
		expect(background.queryByRole("button", { pressed: true })).toBeNull();

		for (const typed of ["red;", "#12", "#gggggg"]) {
			await user.clear(input);
			await user.type(input, typed);
			expect(apply, typed).toBeDisabled();
			expect(input).toHaveAttribute("aria-invalid", "true");
		}
		await user.clear(input);
		await user.type(input, "#1A7F5A");
		await user.click(apply);
		await waitFor(() => expect(lastPatch()?.style_config).toEqual({ level: 2, background_color: "#1a7f5a" }));

		await openColorMenu();
		await menu.pick("Background color", "Default");
		await waitFor(() => expect(lastPatch()?.style_config).toEqual({ level: 2 }));
	});

	it("warns, without blocking, when two custom colors are hard to read together", async () => {
		const user = userEvent.setup();
		renderEditor({ style_config: { background_color: "#ffffff" } });
		await openColorMenu();
		const text = within(screen.getByRole("group", { name: "Text color" }));
		const input = text.getByRole("textbox", { name: "Custom color" });
		await user.type(input, "#111111");
		expect(text.queryByRole("alert")).toBeNull();
		await user.clear(input);
		await user.type(input, "#ffff00");
		expect(text.getByRole("alert")).toHaveTextContent("hard to read");
		expect(text.getByRole("button", { name: "Apply" })).toBeEnabled();
	});

	it("only offers a background for a database", async () => {
		renderEditor({ type: DATABASE_VIEW, content: null, data_config: { database_id: "db-1", view_id: "view-1" } });
		await openColorMenu();
		expect(screen.getByRole("group", { name: "Background color" })).toBeInTheDocument();
		expect(screen.queryByRole("group", { name: "Text color" })).toBeNull();
	});

	it("opens the same colors from the palette button of a section", async () => {
		const user = userEvent.setup();
		renderEditor({ type: SECTION, content: {}, style_config: { tone: "info" }, is_open: true });
		await user.click(screen.getByRole("button", { name: "Change section color" }));
		await user.click(within(screen.getByRole("group", { name: "Background color" })).getByRole("button", { name: "Green" }));
		await waitFor(() => expect(lastPatch()?.style_config).toEqual({ background_color: "green" }));
	});

	it("lets a callout tone replace the background color", async () => {
		const user = userEvent.setup();
		renderEditor({ type: CALLOUT, content: { text: "Careful" }, style_config: { text_color: "red", background_color: "pink" } });
		await user.click(screen.getByRole("button", { name: "Change callout style" }));
		await user.click(await screen.findByRole("button", { name: /Warning/ }));
		await waitFor(() => expect(lastPatch()?.style_config).toEqual({ text_color: "red", tone: "warning" }));
	});

	it("keeps the colors when the block turns into another type", async () => {
		const user = userEvent.setup();
		renderEditor({ content: { text: "Quote me" }, style_config: { text_color: "purple", background_color: "purple" } });
		await user.click(screen.getByRole("button", { name: "Block actions" }));
		await user.click(await screen.findByRole("option", { name: "Turn into" }));
		await user.click(await screen.findByRole("option", { name: "Quote" }));
		await waitFor(() => expect(lastPatch()).toMatchObject({ type: PageBlockType.QUOTE }));
		expect(lastPatch().style_config).toEqual({ text_color: "purple", background_color: "purple" });
	});

	it("keeps the colors after a markdown shortcut", async () => {
		renderEditor({ content: { text: "" }, style_config: { text_color: "orange" } });
		const input = screen.getByRole("combobox") as HTMLTextAreaElement;
		fireEvent.change(input, { target: { value: "## ", selectionStart: 3 } });
		await waitFor(() => expect(lastPatch()).toMatchObject({ type: HEADER }));
		expect(lastPatch().style_config).toEqual({ level: 2, text_color: "orange" });
	});

	it("starts the next block without colors on Enter", async () => {
		renderEditor({ content: { text: "Colored" }, style_config: { background_color: "blue" } });
		const input = screen.getByRole("combobox") as HTMLTextAreaElement;
		fireEvent.keyDown(input, { key: "Enter" });
		await waitFor(() => expect(http.post).toHaveBeenCalled());
		expect(http.post.mock.calls[0][1]).toMatchObject({ type: TEXT, style_config: {} });
	});

	it("has no color action for people who can only read", async () => {
		const user = userEvent.setup();
		renderWithClient(
			<PageBlockList pageId='page-1' blocks={buildPageBlockTree([makePageBlock({ type: TOGGLE })])} canEdit={false} isLocked />,
		);
		await user.click(screen.getByRole("button", { name: "Block actions" }));
		expect(await screen.findByRole("menuitem", { name: "Copy link to block" })).toBeInTheDocument();
		expect(screen.queryByText("Color")).toBeNull();
	});
});
