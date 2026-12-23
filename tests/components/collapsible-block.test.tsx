import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import type { TemplateBlock, TemplateDatabaseSnapshot } from "@/entities/template";
import { TemplateDatabasePreview } from "@/features/template-preview";
import { TemplateBlockRenderer } from "@/features/template-preview/ui/template-block-renderer";
import { PageBlockRenderer } from "@/widgets/page-block/ui/page-block-renderer";
import { ReadOnlyPageBlockRenderer, type ReadOnlyPageBlockNode } from "@/widgets/page-block/ui/read-only-page-block-renderer";
import { PageBlockActionMenu } from "@/widgets/page-block-editor/ui/page-block-action-menu";
import { PageBlockEditorProvider } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { makePageBlock } from "../utils/page-block-fixture";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));
vi.mock("@/widgets/database-view/ui/database-view-block", () => ({
	DatabaseViewBlock: ({ viewId }: { viewId: string }) => <div>Opened {viewId}</div>,
}));
vi.mock("@/shared/ui/mermaid-diagram", () => ({ MermaidDiagram: () => <div data-testid='diagram' /> }));
vi.mock("@uiw/react-codemirror", () => ({ oneDark: [], Prec: { highest: (extension: unknown) => extension }, EditorView: { theme: () => [] }, default: () => <textarea aria-label='Code' /> }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
Element.prototype.scrollIntoView ??= () => {};

const makeBlock = (is_open: boolean, type = PageBlockType.DATABASE_VIEW) =>
	buildPageBlockTree([makePageBlock({ type, is_open, data_config: { database_id: "db-1", view_id: "view-2" } })])[0];
const arrow = () => screen.queryByRole("button", { name: "Expand database" });
const requested = () => http.get.mock.calls.map(([url]) => url as string);

beforeEach(() => {
	vi.resetAllMocks();
	http.get.mockResolvedValue({ data: { data: { id: "db-1", name: "Tasks", properties: [] } } });
	http.patch.mockResolvedValue({ data: { data: {} } });
});

describe("collapsed database", () => {
	it("shows only the editable name, without loading rows or views", async () => {
		renderWithClient(<PageBlockRenderer block={makeBlock(false)} />);
		expect(await screen.findByDisplayValue("Tasks")).toBeInTheDocument();
		expect(screen.queryByText(/Opened/)).toBeNull();
		expect(requested()).toEqual(["/databases/db-1"]);
	});

	it("saves the opened state for everyone when an editor uses the arrow", async () => {
		const block = makeBlock(false);
		const { rerender } = renderWithClient(<PageBlockRenderer block={block} />);
		await userEvent.click(arrow()!);
		await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1));
		expect(http.patch.mock.calls[0][0]).toBe(`/pageBlock/${block.id}`);
		expect(JSON.parse(JSON.stringify(http.patch.mock.calls[0][1]))).toEqual({ is_open: true });
		rerender(<PageBlockRenderer block={{ ...block, is_open: true }} />);
		expect(screen.getByText("Opened view-2")).toBeInTheDocument();
		expect(arrow()).toBeNull();
	});

	it("opens only on the reader's screen, by keyboard, and saves nothing", async () => {
		renderWithClient(<ReadOnlyPageBlockRenderer block={makeBlock(false)} />);
		expect(await screen.findByRole("heading", { name: "Tasks" })).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).toBeNull();
		act(() => arrow()!.focus());
		await userEvent.keyboard("{Enter}");
		expect(screen.getByText("Opened view-2")).toBeInTheDocument();
		expect(document.activeElement).not.toBe(document.body);
		expect(http.patch).not.toHaveBeenCalled();
	});

	it("shows the name on a public page and opens there without any request", async () => {
		const database = { id: "db-1", name: "Public tasks", view: { id: "v", name: "Main", type: "TABLE", properties: [] }, properties: [], rows: [] };
		renderWithClient(<ReadOnlyPageBlockRenderer block={{ ...makeBlock(false), database } as unknown as ReadOnlyPageBlockNode} disableDatabaseView />);
		expect(screen.getByRole("heading", { name: "Public tasks" })).toBeInTheDocument();
		expect(screen.queryByRole("table")).toBeNull();
		await userEvent.click(arrow()!);
		expect(screen.getByRole("table")).toBeInTheDocument();
		expect(http.get).not.toHaveBeenCalled();
		expect(http.patch).not.toHaveBeenCalled();
	});

	it("stays collapsed in a template preview until it is opened", async () => {
		const database = { id: "db-1", version_id: "v", name: "Template tasks", properties: [], views: [{ id: "v", name: "Main", type: "TABLE", properties: [] }], rows: [] } as unknown as TemplateDatabaseSnapshot;
		const block = { id: "b", type: "DATABASE_VIEW", is_open: false, data_config: { database_id: "db-1" } } as unknown as TemplateBlock;
		renderWithClient(<TemplateDatabasePreview block={block} databases={[database]} />);
		expect(screen.getByRole("heading", { name: "Template tasks" })).toBeInTheDocument();
		expect(screen.queryByText("Main")).toBeNull();
		await userEvent.click(arrow()!);
		expect(screen.getByText("Main")).toBeInTheDocument();
	});
});

describe("collapsed diagram", () => {
	const diagram = (is_open: boolean) => ({ ...makeBlock(is_open, PageBlockType.MERMAID), content: { text: "graph TD; A-->B" } });
	const open = () => screen.queryByRole("button", { name: "Expand diagram" });

	it("shows a label instead of the drawing and saves the opened state", async () => {
		const block = diagram(false);
		const { rerender } = renderWithClient(<PageBlockRenderer block={block} />);
		expect(screen.getByText("Mermaid diagram")).toBeInTheDocument();
		expect(screen.queryByTestId("diagram")).toBeNull();
		await userEvent.click(open()!);
		await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1));
		expect(JSON.parse(JSON.stringify(http.patch.mock.calls[0][1]))).toEqual({ is_open: true });
		rerender(<PageBlockRenderer block={diagram(true)} />);
		expect(screen.getByTestId("diagram")).toBeInTheDocument();
		expect(open()).toBeNull();
	});

	it.each([
		["a reader", () => <ReadOnlyPageBlockRenderer block={diagram(false)} />],
		["a template preview", () => <TemplateBlockRenderer block={{ ...diagram(false), type: "MERMAID" } as never} databases={[]} />],
	])("opens for %s without saving", async (_name, view) => {
		renderWithClient(view());
		expect(screen.queryByTestId("diagram")).toBeNull();
		await userEvent.click(open()!);
		expect(screen.getByTestId("diagram")).toBeInTheDocument();
		expect(http.patch).not.toHaveBeenCalled();
	});

	it("starts open when a collapsed block is turned into a diagram", async () => {
		renderWithClient(
			<PageBlockEditorProvider orderedBlockIds={[]}>
				<PageBlockActionMenu block={makeBlock(false, PageBlockType.TEXT)} />
			</PageBlockEditorProvider>,
		);
		await userEvent.click(screen.getByRole("option", { name: "Turn into" }));
		await userEvent.click(screen.getByRole("option", { name: /Mermaid diagram/ }));
		await waitFor(() => expect(http.patch.mock.calls[0]?.[1]).toMatchObject({ type: "MERMAID", is_open: true }));
	});
});

describe("block menu", () => {
	const openMenu = (is_open: boolean, type?: PageBlockType) =>
		renderWithClient(
			<PageBlockEditorProvider orderedBlockIds={[]}>
				<PageBlockActionMenu block={makeBlock(is_open, type)} />
			</PageBlockEditorProvider>,
		);

	it.each([
		[true, "Collapse", PageBlockType.DATABASE_VIEW],
		[false, "Expand", PageBlockType.DATABASE_VIEW],
		[true, "Collapse", PageBlockType.MERMAID],
		[false, "Expand", PageBlockType.MERMAID],
	])("with is_open %s offers %s for %s", async (isOpen, label, type) => {
		openMenu(isOpen, type);
		await userEvent.click(screen.getByRole("option", { name: label }));
		await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1));
		expect(JSON.parse(JSON.stringify(http.patch.mock.calls[0][1]))).toEqual({ is_open: !isOpen });
	});

	it("offers it for databases and diagrams only", () => {
		openMenu(true, PageBlockType.TEXT);
		expect(screen.getByRole("option", { name: /Duplicate/ })).toBeInTheDocument();
		expect(screen.queryByRole("option", { name: "Collapse" })).toBeNull();
	});
});
