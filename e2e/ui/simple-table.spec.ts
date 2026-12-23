import type { Locator, Page } from "@playwright/test";
import { runBackendScript } from "../support/environment";
import { type Account, createPage, expect, readData, test } from "../support/fixtures";

type Cell = { text: string; background_color?: string; text_color?: string };
type Table = { rows: { cells: Cell[] }[]; columnWidths?: (number | null)[] };

const GREEN = { light: "rgb(211, 238, 221)", dark: "rgb(36, 61, 48)" };
const tableContent = () => ({
	rows: ["Topic Person Day", "Tools Buddy Mon", "Pay Team Tue"].map((row, index) => ({
		id: `r${index}`,
		cells: row.split(" ").map((text, column) => ({ id: `c${index}-${column}`, text })),
	})),
	hasHeaderRow: true,
	hasHeaderColumn: false,
});

async function addTable(owner: Account, pageId: string, style_config = {}) {
	return readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, parent_block_id: null, type: "TABLE_SIMPLE", content: tableContent(), style_config, data_config: {}, is_open: true },
		}),
	);
}

async function readTable(owner: Account, pageId: string, id: string) {
	const blocks = await readData<{ id: string; content: Table }[]>(await owner.api.get(`pageBlock/page/${pageId}`));
	return blocks.find((block) => block.id === id)!.content;
}

const textsOf = (table: Table) => table.rows.map((row) => row.cells.map((cell) => cell.text).join(" "));

async function savedBy(page: Page, action: () => Promise<void>) {
	let saves = 0;
	const count = (request: { method(): string; url(): string }) => {
		if (request.method() === "PATCH" && request.url().includes("/pageBlock/")) saves += 1;
	};
	page.on("request", count);
	const response = page.waitForResponse((item) => item.request().method() === "PATCH" && item.url().includes("/pageBlock/"));
	await action();
	expect((await response).ok()).toBe(true);
	await page.waitForTimeout(300);
	page.off("request", count);
	expect(saves).toBe(1);
}

async function drag(page: Page, from: Locator, to: Locator, offset = { x: 0, y: 0 }) {
	const start = (await from.boundingBox())!;
	const end = (await to.boundingBox())!;
	await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
	await page.mouse.down();
	await page.mouse.move(end.x + end.width / 2 + offset.x, end.y + end.height / 2 + offset.y, { steps: 8 });
	await page.mouse.up();
}

test("resizes, reorders, sweeps and colors a table, and shows it the same everywhere", async ({ owner, browser, baseURL }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Styled table");
	const { id } = await addTable(owner, pageId);
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const cell = (row: number, column: number) => page.locator(`#block-${id} td[data-row="${row}"][data-column="${column}"]`);
	const read = () => readTable(owner, pageId, id);
	await expect(cell(0, 0)).toBeVisible();

	const before = (await cell(0, 0).boundingBox())!.width;
	const handle = page.getByRole("separator", { name: "Resize Topic column" });
	await savedBy(page, () => drag(page, handle, handle, { x: 100, y: 0 }));
	const width = (await read()).columnWidths![0]!;
	expect(Math.abs(width - before - 100)).toBeLessThanOrEqual(3);

	await cell(0, 2).hover();
	await savedBy(page, () => drag(page, cell(0, 0).locator("[data-column-grip]"), cell(0, 2), { x: 20, y: 0 }));
	let table = await read();
	expect(textsOf(table)).toEqual(["Person Day Topic", "Buddy Mon Tools", "Team Tue Pay"]);
	expect(table.columnWidths).toEqual([null, null, width]);

	await savedBy(page, () => drag(page, cell(2, 0).locator("[data-row-grip]"), cell(1, 0), { x: 0, y: -10 }));
	expect(textsOf(await read())).toEqual(["Person Day Topic", "Team Tue Pay", "Buddy Mon Tools"]);

	await drag(page, cell(2, 1).locator("input"), cell(1, 0).locator("input"));
	await expect(page.locator("[data-selected-cell]")).toHaveCount(4);
	await owner.context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.keyboard.press("Control+c");
	expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n")).toBe("Team\tTue\nBuddy\tMon");
	await page.getByRole("button", { name: "Color selected cells" }).click();
	await savedBy(page, () => page.getByRole("group", { name: "Background color" }).getByRole("button", { name: "Green" }).click());
	await expect(page.locator("[data-selected-cell]")).toHaveCount(4);

	await drag(page, cell(2, 0).locator("input"), cell(2, 1).locator("input"));
	await expect(page.locator("[data-selected-cell]")).toHaveCount(2);
	await savedBy(page, () => page.keyboard.press("Delete"));
	table = await read();
	expect(textsOf(table)).toEqual(["Person Day Topic", "Team Tue Pay", "  Tools"]);
	expect(table.rows.map((row) => row.cells.map((item) => item.background_color ?? "-").join(" "))).toEqual(["- - -", "green green -", "green green -"]);

	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { subdomain } = await readData<{ subdomain: string }>(await owner.api.post(`page/${pageId}/publication`, { data: { include_descendants: false } }));
	const guest = await browser.newContext({ baseURL, locale: "en-US" });
	const site = await guest.newPage();
	for (const scheme of ["light", "dark"] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		await page.reload();
		await expect(cell(1, 0)).toHaveCSS("background-color", GREEN[scheme]);
		expect(Math.round((await cell(0, 2).boundingBox())!.width)).toBe(width);
	}
	await site.goto(`/public/${subdomain}`);
	const shown = site.locator("td", { hasText: "Team" });
	await expect(shown).toHaveCSS("background-color", /rgb\((211, 238, 221|36, 61, 48)\)/);
	expect(Math.round((await site.locator("td", { hasText: "Pay" }).boundingBox())!.width)).toBe(width);
	await expect(site.locator("[data-row-grip], [data-column-grip], td input")).toHaveCount(0);
	await guest.close();
	await page.close();
});

test("styles a table with the keyboard only and refuses invalid values", async ({ owner }) => {
	const pageId = await createPage(owner, "Keyboard table");
	const { id } = await addTable(owner, pageId, { background_color: "blue" });
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const read = () => readTable(owner, pageId, id);

	await page.getByRole("button", { name: "Options for row 2, column 1" }).focus();
	await page.keyboard.press("Enter");
	await page.getByRole("button", { name: "Move right" }).focus();
	await savedBy(page, () => page.keyboard.press("Enter"));
	expect(textsOf(await read())[1]).toBe("Buddy Tools Mon");

	await page.getByRole("separator", { name: "Resize Person column" }).focus();
	await savedBy(page, () => page.keyboard.press("ArrowRight"));
	expect((await read()).columnWidths?.[0]).toEqual(expect.any(Number));

	await page.getByRole("button", { name: "Table options" }).focus();
	await page.keyboard.press("Enter");
	await page.getByRole("button", { name: "Select whole table" }).focus();
	await page.keyboard.press("Enter");
	await expect(page.locator("[data-selected-cell]")).toHaveCount(9);
	await page.getByRole("button", { name: "Color selected cells" }).focus();
	await page.keyboard.press("Enter");
	const input = page.getByRole("group", { name: "Background color" }).getByRole("textbox", { name: "Custom color" });
	await input.focus();
	await page.keyboard.type("#1a3a2a");
	await savedBy(page, () => page.keyboard.press("Enter"));
	await expect(page.locator(`#block-${id} td`).first()).toHaveCSS("color", "rgb(255, 255, 255)");

	const saved = await read();
	for (const patch of [
		{ ...saved, columnWidths: [5, null, null] },
		{ ...saved, rows: [{ id: "r", cells: [{ id: "c", text: "", background_color: "red;" }] }] },
	]) {
		expect((await owner.api.patch(`pageBlock/${id}`, { data: { content: patch } })).status()).toBe(400);
	}
	expect(await read()).toEqual(saved);
	await page.close();
});
