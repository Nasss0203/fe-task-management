import type { Page } from "@playwright/test";

import { type Account, createPage, expect, readData, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;
const DEFER_CHECK_MS = 3_000;

async function createTextBlock(account: Account, pageId: string, text: string) {
	const { id } = await readData<{ id: string }>(
		await account.api.post("pageBlock", {
			data: { page_id: pageId, type: "TEXT", content: { text }, style_config: {}, data_config: {} },
		}),
	);
	return id;
}

async function setText(account: Account, blockId: string, text: string) {
	await readData(await account.api.patch(`pageBlock/${blockId}`, { data: { content: { text } } }));
}

async function openJoined(account: Account, pageId: string): Promise<Page> {
	const page = await account.context.newPage();
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(`page:${pageId}`)) {
					resolve();
				}
			});
		});
	});
	await page.goto(`/page/${pageId}`);
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);
	return page;
}

test("shows blocks created and edited elsewhere on an open page", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime blocks");
	await createTextBlock(owner, pageId, "Alpha");

	const page = await openJoined(owner, pageId);
	const editors = page.locator("[data-page-block-editor] textarea");
	await expect(editors).toHaveCount(1);
	await expect(editors.first()).toHaveValue("Alpha");

	const bravoId = await createTextBlock(owner, pageId, "Bravo");
	await expect(editors).toHaveCount(2, { timeout: PUSH_DEADLINE_MS });
	await expect(editors.nth(1)).toHaveValue("Bravo");

	await setText(owner, bravoId, "Bravo edited");
	await expect(editors.nth(1)).toHaveValue("Bravo edited", { timeout: PUSH_DEADLINE_MS });
	await page.close();
});

test("keeps unsaved typing and refreshes once the editor loses focus", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime typing");
	const alphaId = await createTextBlock(owner, pageId, "Alpha");
	const bravoId = await createTextBlock(owner, pageId, "Bravo");

	const page = await openJoined(owner, pageId);
	const editors = page.locator("[data-page-block-editor] textarea");
	const alpha = editors.nth(0);
	const bravo = editors.nth(1);
	await expect(bravo).toHaveValue("Bravo");

	await alpha.click();
	await page.keyboard.press("End");
	await page.keyboard.type(" typing");
	await setText(owner, bravoId, "Bravo remote");
	await page.waitForTimeout(DEFER_CHECK_MS);
	await expect(alpha).toHaveValue("Alpha typing");
	await expect(alpha).toBeFocused();

	await alpha.blur();
	await expect(bravo).toHaveValue("Bravo remote", { timeout: PUSH_DEADLINE_MS });
	await expect(alpha).toHaveValue("Alpha typing");
	await expect
		.poll(async () => {
			const blocks = await readData<Array<{ id: string; content: { text?: string } }>>(
				await owner.api.get(`pageBlock/page/${pageId}`),
			);
			return blocks.find((block) => block.id === alphaId)?.content.text;
		})
		.toBe("Alpha typing");
	await page.close();
});
