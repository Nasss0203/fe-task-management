import type { Locator, Page } from "@playwright/test";

import { createPage, expect, readData, test, type Account } from "../support/fixtures";
import { API_URL } from "../support/environment";

const API_DELAY_MS = 600;

async function openWithSlowWrites(owner: Account, pageId: string) {
	const page = await owner.context.newPage();
	await page.route(`${API_URL}/**`, async (route) => {
		if (route.request().method() !== "GET") {
			await new Promise((resolve) => setTimeout(resolve, API_DELAY_MS));
		}
		await route.continue();
	});
	await page.goto(`/page/${pageId}`);
	return page;
}

async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error("Element is not visible");
	return box;
}

const blockTexts = (page: Page) =>
	page
		.locator("[data-block-row]")
		.evaluateAll((rows) =>
			rows.map((row) => row.querySelector("textarea")?.value || (row as HTMLElement).innerText.trim()),
		);

test("drops blocks at once, also from the gap between two blocks", async ({ owner }) => {
	const pageId = await createPage(owner, "Drag blocks");
	for (const text of ["One", "Two", "Three", "Four"]) {
		await readData(
			await owner.api.post("pageBlock", {
				data: { page_id: pageId, type: "TEXT", content: { text }, style_config: {}, data_config: {} },
			}),
		);
	}
	const page = await openWithSlowWrites(owner, pageId);
	const rows = page.locator("[data-block-row]");
	await expect(rows).toHaveCount(4);

	const pickUp = async (index: number) => {
		await rows.nth(index).hover();
		const handle = await boxOf(rows.nth(index).getByRole("button", { name: "Block actions" }));
		await page.mouse.move(handle.x + 10, handle.y + 10);
		await page.mouse.down();
	};

	await pickUp(0);
	const third = await boxOf(rows.nth(2));
	const fourth = await boxOf(rows.nth(3));
	await page.mouse.move(third.x + 200, (third.y + third.height + fourth.y) / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(() => blockTexts(page), { timeout: 400, intervals: [20] })
		.toEqual(["Two", "Three", "One", "Four"]);

	await pickUp(0);
	const last = await boxOf(rows.nth(3));
	await page.mouse.move(last.x + last.width - 40, last.y + last.height - 4, { steps: 8 });
	await page.mouse.up();
	await expect.poll(() => blockTexts(page), { timeout: 400, intervals: [20] })
		.toEqual(["Three", "One", "Four", "Two"]);
	await pickUp(3);
	const top = await boxOf(rows.nth(0));
	await page.mouse.move(top.x + 60, top.y + 3, { steps: 8 });
	await page.mouse.up();
	await expect.poll(() => blockTexts(page), { timeout: 400, intervals: [20] })
		.toEqual(["Two", "Three", "One", "Four"]);

	await pickUp(3);
	const first = await boxOf(rows.nth(0));
	await page.mouse.move(first.x + 200, first.y + 3, { steps: 8 });
	await page.mouse.up();
	const expected = ["Four", "Two", "Three", "One"];
	await expect.poll(() => blockTexts(page), { timeout: 400, intervals: [20] }).toEqual(expected);
	const end = Date.now() + 3 * API_DELAY_MS;
	while (Date.now() < end) expect(await blockTexts(page)).toEqual(expected);

	await page.reload();
	await expect(rows).toHaveCount(4);
	await expect.poll(() => blockTexts(page)).toEqual(expected);
	await page.close();
});

test("drops a card where the pointer is, down to the end of a column", async ({ owner }) => {
	const pageId = await createPage(owner, "Drag cards");
	const { id: databaseId } = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, { data: { name: "Tasks" } }),
	);
	await readData(
		await owner.api.post(`databases/${databaseId}/properties`, { data: { name: "Status", type: "STATUS" } }),
	);
	const { id: viewId } = await readData<{ id: string }>(
		await owner.api.post(`databases/${databaseId}/views`, { data: { name: "Board", type: "BOARD" } }),
	);
	const { id: blockId } = await readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, type: "DATABASE_VIEW", content: {}, style_config: {}, data_config: {} },
		}),
	);
	await readData(
		await owner.api.post(`pageBlock/${blockId}/database-views`, {
			data: { database_id: databaseId, view_id: viewId },
		}),
	);
	const { properties } = await readData<{
		properties: { id: string; type: string; options: { id: string; name: string }[] }[];
	}>(await owner.api.get(`databases/${databaseId}`));
	const title = properties.find(({ type }) => type === "TITLE");
	const status = properties.find(({ type }) => type === "STATUS");
	for (const [name, group] of [
		["Plan", "Not started"],
		["Write", "Not started"],
		["Build", "In progress"],
		["Test", "In progress"],
	]) {
		const row = await readData<{ id: string }>(
			await owner.api.post(`databases/${databaseId}/rows`, { data: { parentRowId: null } }),
		);
		const option = status?.options.find((item) => item.name === group);
		for (const [property, value] of [[title?.id, name], [status?.id, option?.id]]) {
			await readData(await owner.api.patch(`database-rows/${row.id}/values/${property}`, { data: { value } }));
		}
	}

	const page = await openWithSlowWrites(owner, pageId);
	const column = (name: string) => page.getByRole("region", { name: `${name} column` });
	const cards = (name: string) =>
		column(name).locator("article").evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));
	const drag = async (name: string, to: { x: number; y: number }) => {
		const from = await boxOf(page.locator(`article[aria-label="${name}"]`));
		await page.mouse.move(from.x + 40, from.y + 12);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 10 });
		await page.mouse.up();
	};
	await expect.poll(() => cards("In progress")).toEqual(["Build", "Test"]);

	const build = await boxOf(page.locator('article[aria-label="Build"]'));
	await drag("Plan", { x: build.x + 60, y: build.y + build.height - 4 });
	await expect.poll(() => cards("In progress"), { timeout: 400, intervals: [20] }).toEqual(["Build", "Plan", "Test"]);

	const last = await boxOf(page.locator('article[aria-label="Test"]'));
	await drag("Write", { x: last.x + 60, y: last.y + last.height + 90 });
	const expected = ["Build", "Plan", "Test", "Write"];
	await expect.poll(() => cards("In progress"), { timeout: 400, intervals: [20] }).toEqual(expected);
	const end = Date.now() + 3 * API_DELAY_MS;
	while (Date.now() < end) expect(await cards("In progress")).toEqual(expected);

	await page.reload();
	await expect.poll(() => cards("In progress")).toEqual(expected);
	await page.close();
});
