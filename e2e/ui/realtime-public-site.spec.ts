import type { Page } from "@playwright/test";
import { type Account, createPage, expect, readData, test } from "../support/fixtures";

import { runBackendScript } from "../support/environment";

const JOIN_FRAME = '42/realtime,["join",';
const PUSH_DEADLINE = 10_000;

async function openJoined(page: Page, url: string, room: string) {
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes('"' + room + '"')) resolve();
			});
		});
	});
	await page.goto(url);
	await joined;
	await page.waitForTimeout(2_000);
}

async function createText(owner: Account, pageId: string, text: string) {
	return readData<{ id: string }>(await owner.api.post("pageBlock", {
		data: { page_id: pageId, type: "TEXT", content: { text }, style_config: {}, data_config: {} },
	}));
}

async function publish(owner: Account, pageId: string) {
	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	return readData<{ site_id: string; subdomain: string }>(
		await owner.api.post("page/" + pageId + "/publication", { data: { include_descendants: false } }),
	);
}

test("refreshes an anonymous site after an app block edit and database row creation", async ({ owner, browser, baseURL }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime public site");
	const { id: blockId } = await createText(owner, pageId, "Before the public edit");
	const database = await readData<{ id: string }>(
		await owner.api.post("pages/" + pageId + "/databases", { data: { name: "Realtime public table" } }),
	);
	const databasePath = "databases/" + database.id;
	const { id: viewId } = await readData<{ id: string }>(
		await owner.api.post(databasePath + "/views", { data: { name: "Table", type: "TABLE" } }),
	);
	const { id: databaseBlockId } = await readData<{ id: string }>(await owner.api.post("pageBlock", {
		data: { page_id: pageId, type: "DATABASE_VIEW", content: {}, style_config: {}, data_config: {} },
	}));
	await readData(await owner.api.post("pageBlock/" + databaseBlockId + "/database-views", {
		data: { database_id: database.id, view_id: viewId },
	}));
	await readData(await owner.api.post(databasePath + "/rows", { data: { parentRowId: null } }));
	const { subdomain } = await publish(owner, pageId);
	const guest = await browser.newContext({ baseURL, locale: "en-US" });
	try {
		const page = await guest.newPage();
		await openJoined(page, "/public/" + subdomain, "public-page:" + pageId);
		await expect(page.getByText("Before the public edit", { exact: true })).toBeVisible();
		const table = page.getByRole("table");
		const rowCount = await table.getByRole("row").count();
		await expect(table).toBeVisible();

		await readData(await owner.api.patch("pageBlock/" + blockId, { data: { content: { text: "After the public edit" } } }));
		await expect(page.getByText("After the public edit", { exact: true })).toBeVisible({ timeout: PUSH_DEADLINE });

		await readData(await owner.api.post(databasePath + "/rows", { data: { parentRowId: null } }));
		await expect(table.getByRole("row")).toHaveCount(rowCount + 1, { timeout: PUSH_DEADLINE });
	} finally {
		await guest.close();
	}
});

test("refreshes an app tab when an authorized member edits on the site", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime public editing");
	await createText(owner, pageId, "Before editing on site");
	const { site_id, subdomain } = await publish(owner, pageId);
	await readData(await owner.api.patch("page/" + pageId + "/publication/settings", {
		params: { site_id },
		data: { allow_updates: true },
	}));

	const app = await owner.context.newPage();
	const site = await owner.context.newPage();
	try {
		await openJoined(app, "/page/" + pageId, "page:" + pageId);
		await openJoined(site, "/public/" + subdomain, "public-page:" + pageId);
		const textarea = site.locator("[data-page-block-editor] textarea").first();
		await expect(textarea).toHaveValue("Before editing on site");
		await textarea.fill("Edited on the site");
		await textarea.blur();
		await expect(app.locator("[data-page-block-editor] textarea").first()).toHaveValue("Edited on the site", { timeout: PUSH_DEADLINE });
	} finally {
		await site.close();
		await app.close();
	}
});
