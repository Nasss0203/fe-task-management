import type { Locator, Page } from "@playwright/test";
import { APP_URL, runBackendScript } from "../support/environment";
import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

const openSidebar = async (page: Page) => {
	await page.getByRole("button", { name: "Toggle Sidebar" }).click();
	const sidebar = page.locator('[data-sidebar="sidebar"][data-mobile="true"]');
	await expect(sidebar).toBeVisible();
	return sidebar;
};

const openPageMenu = async (page: Page, title: string) => {
	const sidebar = await openSidebar(page);
	await sidebar
		.locator("div.group\\/page")
		.filter({ has: page.getByRole("button", { name: title, exact: true }) })
		.getByRole("button", { name: "More page actions" })
		.click();
	return page.getByRole("menu");
};

async function openPageAt(owner: Account, pageId: string, width: number) {
	const page = await owner.context.newPage();
	await page.setViewportSize({ width, height: 740 });
	await page.goto(`/page/${pageId}`);
	await expect(page.locator("header").getByRole("button", { name: "More page actions" })).toBeVisible();
	return page;
}

async function addBlock(owner: Account, pageId: string, type: string, content: object) {
	return readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, type, content, style_config: {}, data_config: {} },
		}),
	);
}

async function expectInsideScreen(overlay: Locator) {
	await expect(overlay).toBeVisible();
	await expect(overlay).toBeInViewport({ ratio: 0.99 });
}

async function addFilterableDatabase(owner: Account, pageId: string) {
	const { id: databaseId } = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, { data: { name: "Tasks" } }),
	);
	await readData(
		await owner.api.post(`databases/${databaseId}/properties`, {
			data: { name: "Status", type: "STATUS" },
		}),
	);
	const { id: viewId } = await readData<{ id: string }>(
		await owner.api.post(`databases/${databaseId}/views`, {
			data: { name: "Table", type: "TABLE" },
		}),
	);
	const block = await addBlock(owner, pageId, "DATABASE_VIEW", {});
	await readData(
		await owner.api.post(`pageBlock/${block.id}/database-views`, {
			data: { database_id: databaseId, view_id: viewId },
		}),
	);
}

for (const width of [360, 390]) {
	test(`keeps the comment, filter, option, page and trash menus inside a ${width}px screen`, async ({ owner }) => {
		const title = `Mobile overlays ${width} ${Date.now()}`;
		const pageId = await createPage(owner, title);
		await addBlock(owner, pageId, "TEXT", { text: "Block with comments" });
		await addFilterableDatabase(owner, pageId);
		const page = await openPageAt(owner, pageId, width);

		await page.getByRole("button", { name: "Comment on block" }).first().click();
		await expectInsideScreen(page.locator("[data-slot='popover-content']"));
		await page.keyboard.press("Escape");

		await page.getByRole("button", { name: "Filter", exact: true }).click();
		await page.getByRole("dialog").getByRole("button", { name: "Name" }).click();
		await expectInsideScreen(page.locator("[data-slot='popover-content']"));
		await page.keyboard.press("Escape");

		await page.getByRole("table").getByRole("button", { name: /Status/ }).first().click();
		await page.getByRole("button", { name: /3 options/ }).click();
		await page.getByRole("button", { name: "In progress" }).click();
		await expect(page.locator("[data-slot='popover-content']")).toHaveCount(2);
		await expectInsideScreen(page.locator("[data-slot='popover-content']").last());
		await page.keyboard.press("Escape");
		await expect(page.locator("[data-slot='popover-content']")).toHaveCount(1);
		await page.keyboard.press("Escape");
		await expect(page.locator("[data-slot='popover-content']")).toHaveCount(0);

		await expectInsideScreen(await openPageMenu(page, title));
		await page.keyboard.press("Escape");
		await expect(page.getByRole("menu")).toHaveCount(0);

		await page.getByRole("button", { name: "Trash", exact: true }).click();
		await expectInsideScreen(page.locator("[data-slot='popover-content']"));
		await page.close();
	});
}

test("renames and moves a page from dialogs on a phone", async ({ owner }) => {
	const title = `Phone page ${Date.now()}`;
	const parentTitle = `Phone parent ${Date.now()}`;
	const parentId = await createPage(owner, parentTitle);
	const pageId = await createPage(owner, title);
	const page = await openPageAt(owner, pageId, 360);
	const readPage = async () =>
		readData<{ title: string; parent_page_id: string | null }>(
			await owner.api.get(`page/${pageId}`),
		);

	const menu = await openPageMenu(page, title);
	await expect(menu.getByRole("menuitem", { name: "Export Markdown" })).toBeVisible();
	await expect(menu.getByRole("menuitem", { name: "Import / Export" })).toHaveCount(0);
	await menu.getByRole("menuitem", { name: "Rename" }).click();
	const rename = page.getByRole("dialog", { name: "Rename" });
	await expectInsideScreen(rename);
	const input = rename.getByRole("textbox");
	await expect(input).toBeFocused();
	await input.fill(`${title} renamed`);
	await input.press("Enter");
	await expect(rename).toHaveCount(0);
	await expect.poll(async () => (await readPage()).title).toBe(`${title} renamed`);

	await page.reload();
	await (await openPageMenu(page, `${title} renamed`))
		.getByRole("menuitem", { name: "Move to", exact: true })
		.click();
	const move = page.getByRole("dialog", { name: "Move to" });
	await expectInsideScreen(move);
	await move.getByRole("textbox").fill(parentTitle);
	await move.getByRole("button", { name: parentTitle }).click();
	await expect(move).toHaveCount(0);
	await expect.poll(async () => (await readPage()).parent_page_id).toBe(parentId);
	await page.close();
});

test("scrolls a tall dialog inside a short phone screen", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.setViewportSize({ width: 360, height: 420 });
	await page.goto("/dashboard");
	const sidebar = await openSidebar(page);
	await sidebar.locator("[data-tour='workspace-menu']").click();
	await page.getByRole("menuitem", { name: "New workspace" }).click();

	const dialog = page.getByRole("dialog", { name: "Create a new workspace" });
	await expectInsideScreen(dialog);
	const create = dialog.getByRole("button", { name: "Create workspace" });
	await create.scrollIntoViewIfNeeded();
	await expect(create).toBeInViewport({ ratio: 1 });
	await page.close();
});

test("breaks long links on a published page instead of widening it", async ({ owner, browser }) => {
	const title = `Phone site ${Date.now()}`;
	const pageId = await createPage(owner, title);
	await addBlock(owner, pageId, "HEADER", {
		text: `https://example.com/${"averylongaddress".repeat(8)}`,
	});
	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { subdomain } = await readData<{ subdomain: string }>(
		await owner.api.post(`page/${pageId}/publication`, { data: {} }),
	);

	const guest = await browser.newContext({ viewport: { width: 360, height: 740 } });
	const page = await guest.newPage();
	await page.goto(`${APP_URL}/public/${subdomain}`);
	await expect(page.getByTestId("public-block-list").getByRole("link")).toBeVisible();
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
	).toBeLessThanOrEqual(0);
	await guest.close();
});

test("offers no Rename for a locked page on a phone", async ({ owner }) => {
	const title = `Locked page ${Date.now()}`;
	const pageId = await createPage(owner, title);
	const locked = await owner.api.patch(`page/${pageId}/lock`, { data: { locked: true } });
	expect(locked.ok()).toBe(true);
	const page = await openPageAt(owner, pageId, 360);

	const menu = await openPageMenu(page, title);
	await expect(menu.getByRole("menuitem", { name: "Move to", exact: true })).toBeVisible();
	await expect(menu.getByRole("menuitem", { name: "Rename" })).toHaveCount(0);
	await page.close();
});

test("still opens the page menu and its submenu to the right on a desktop", async ({ owner }) => {
	const title = `Desktop page ${Date.now()}`;
	const pageId = await createPage(owner, title);
	const page = await openPageAt(owner, pageId, 1280);
	const row = page
		.locator('[data-sidebar="sidebar"] div.group\\/page')
		.filter({ has: page.getByRole("button", { name: title, exact: true }) });
	await row.hover();
	const trigger = row.getByRole("button", { name: "More page actions" });
	await trigger.click();
	const menu = page.getByRole("menu").first();
	await expect(menu).toHaveAttribute("data-side", "right");
	await menu.getByRole("menuitem", { name: "Rename" }).click();
	const submenu = page.locator("[data-slot='dropdown-menu-sub-content']");
	await expect(submenu).toHaveAttribute("data-side", "right");
	await submenu.getByRole("textbox").fill(`${title} renamed`);
	await submenu.getByRole("textbox").press("Enter");
	await expect(page.getByRole("menu")).toHaveCount(0);
	await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue(`${title} renamed`);
	await page.close();
});
