import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { ReadOnlySimpleTableBlock } from "@/entities/page-block/ui/read-only-block-content";
import { SimpleTableBlockEditor } from "@/widgets/page-block-renderer/ui/simple-table-block-editor";
import { makePageBlock } from "../utils/page-block-fixture";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const content = (extra: Record<string, unknown> = {}) => ({
	rows: ["a1 a2", "b1 b2"].map((row, index) => ({ id: `r${index}`, cells: row.split(" ").map((text) => ({ id: text, text })) })),
	hasHeaderRow: false,
	hasHeaderColumn: false,
	...extra,
});
const makeBlock = (extra?: Record<string, unknown>) =>
	buildPageBlockTree([makePageBlock({ type: PageBlockType.TABLE_SIMPLE, content: content(extra) })])[0];
const input = (text: string) => screen.getByDisplayValue<HTMLInputElement>(text);
const saved = () => http.patch.mock.calls.at(-1)?.[1].content;
const grid = () => saved().rows.map((row: { cells: { text: string }[] }) => row.cells.map((cell) => cell.text));
const selectedCells = () => document.querySelectorAll("[data-selected-cell]").length;

async function openMenu(row: number, column: number, item: string) {
	const user = userEvent.setup();
	await user.click(screen.getByRole("button", { name: `Options for row ${row}, column ${column}` }));
	await user.click(await screen.findByRole("button", { name: item }));
	return user;
}

async function selectAll() {
	const user = userEvent.setup();
	await user.click(screen.getByRole("button", { name: "Table options" }));
	await user.click(await screen.findByRole("button", { name: "Select whole table" }));
	await waitFor(() => expect(selectedCells()).toBe(4));
	return user;
}

function sweep(from: string, to: string) {
	const target = input(to);
	document.elementFromPoint = () => target;
	act(() => input(from).focus());
	fireEvent.pointerDown(input(from), { button: 0, buttons: 1, pointerType: "mouse" });
	fireEvent.pointerMove(document, { buttons: 1 });
	fireEvent.pointerUp(document);
}

beforeEach(() => {
	http.patch.mockReset().mockResolvedValue({ data: { data: {} } });
	http.get.mockReset().mockResolvedValue({ data: { data: [] } });
});

describe("simple table editor", () => {
	it("colors a whole row from the cell menu and keeps text that was being typed", async () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		fireEvent.focus(input("a1"));
		fireEvent.change(input("a1"), { target: { value: "typed" } });
		const user = await openMenu(1, 2, "Color row");
		await user.click(within(screen.getByRole("group", { name: "Background color" })).getByRole("button", { name: "Green" }));

		await waitFor(() => expect(saved().rows[0].cells.map((cell: { background_color?: string }) => cell.background_color)).toEqual(["green", "green"]));
		expect(grid()).toEqual([["typed", "a2"], ["b1", "b2"]]);
		expect(saved().rows[1].cells[0]).not.toHaveProperty("background_color");
		expect(input("typed").closest("td")?.style.backgroundColor).toBe("var(--block-bg-green)");
	});

	it("moves rows and columns from the menu, saving once", async () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock({ columnWidths: [100, null] })} />);
		await openMenu(1, 1, "Move right");
		await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1));
		expect(grid()).toEqual([["a2", "a1"], ["b2", "b1"]]);
		expect(saved().columnWidths).toEqual([null, 100]);
		expect(screen.queryByRole("button", { name: "Move left" })).toBeNull();
	});

	it("resizes a column with the keyboard and resets it with a double click", async () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock({ columnWidths: [100, null] })} />);
		const handle = screen.getByRole("separator", { name: "Resize Column 1 column" });
		vi.spyOn(handle.closest("td")!, "getBoundingClientRect").mockReturnValue({ width: 100 } as DOMRect);
		fireEvent.keyDown(handle, { key: "ArrowRight" });
		await waitFor(() => expect(saved().columnWidths).toEqual([116, null]));
		fireEvent.doubleClick(handle);
		await waitFor(() => expect(saved()).not.toHaveProperty("columnWidths"));
	});

	it("selects cells by sweeping, then colors them with one save", async () => {
		const user = userEvent.setup();
		renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		sweep("b2", "a1");
		expect(selectedCells()).toBe(4);
		expect(screen.getByRole("status")).toHaveTextContent("4 cells selected");
		await user.click(screen.getByRole("button", { name: "Color selected cells" }));
		await user.click(within(screen.getByRole("group", { name: "Background color" })).getByRole("button", { name: "Yellow" }));
		await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1));
		expect(saved().rows.flatMap((row: { cells: { background_color?: string }[] }) => row.cells.map((cell) => cell.background_color))).toEqual(Array(4).fill("yellow"));
		expect(selectedCells()).toBe(4);
	});

	it("stays a text selection while the pointer is inside one cell", () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		sweep("a1", "a1");
		expect(selectedCells()).toBe(0);
		expect(input("a1")).toHaveFocus();
	});

	it("copies the selected cells and clears only their text on Delete", async () => {
		const block = makeBlock();
		(block.content as ReturnType<typeof content>).rows[0].cells[0] = { id: "a1", text: "a1", background_color: "red" } as never;
		renderWithClient(<SimpleTableBlockEditor block={block} />);
		sweep("a1", "a2");
		const setData = vi.fn();
		fireEvent.copy(document.activeElement!, { clipboardData: { setData } });
		expect(setData).toHaveBeenCalledWith("text/plain", "a1\ta2");

		fireEvent.keyDown(document.activeElement!, { key: "Delete" });
		await waitFor(() => expect(grid()).toEqual([["", ""], ["b1", "b2"]]));
		expect(saved().rows[0].cells[0].background_color).toBe("red");
	});

	it("drops the selection on Escape, outside, and when a cell is edited", async () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		await selectAll();
		fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		expect(selectedCells()).toBe(0);
		await selectAll();
		fireEvent.pointerDown(document.body);
		expect(selectedCells()).toBe(0);
		await selectAll();
		act(() => input("a1").focus());
		expect(selectedCells()).toBe(0);
		fireEvent.keyDown(input("a1"), { key: "Delete" });
		expect(http.patch).not.toHaveBeenCalled();
	});

	it("does not save a cell that was only visited", () => {
		renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		act(() => input("a1").focus());
		act(() => input("a2").focus());
		expect(http.patch).not.toHaveBeenCalled();
	});

	it("keeps text being typed when the page refreshes underneath", () => {
		const { rerender } = renderWithClient(<SimpleTableBlockEditor block={makeBlock()} />);
		fireEvent.change(input("a1"), { target: { value: "typing" } });
		rerender(<SimpleTableBlockEditor block={makeBlock()} />);
		expect(input("typing")).toBeInTheDocument();
	});
});

it("shows colors and widths without any controls to a reader", () => {
	const value = content({ columnWidths: [120, 200] });
	value.rows[0].cells[1] = { id: "a2", text: "a2", background_color: "#1a3a2a" } as never;
	const { container } = renderWithClient(<ReadOnlySimpleTableBlock block={{ content: value, style_config: null }} />);
	expect(screen.getByText("a2").style.backgroundColor).toBe("rgb(26, 58, 42)");
	expect(screen.getByText("a2").style.color).toBe("rgb(255, 255, 255)");
	expect([...container.querySelectorAll("col")].map((col) => col.style.width)).toEqual(["120px", "200px"]);
	expect(container.querySelectorAll("button, input, [role=separator], [data-row-grip]")).toHaveLength(0);
});
