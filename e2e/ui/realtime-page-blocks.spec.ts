import type { Page } from "@playwright/test";

import { type Account, createPage, expect, readData, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;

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

test("refreshes other blocks while the focused block keeps its typing and saves it", async ({ owner }) => {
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
	await expect(bravo).toHaveValue("Bravo remote", { timeout: PUSH_DEADLINE_MS });
	await expect(alpha).toHaveValue("Alpha typing");
	await expect(alpha).toBeFocused();

	await expect
		.poll(async () => {
			const blocks = await readData<Array<{ id: string; content: { text?: string } }>>(
				await owner.api.get(`pageBlock/page/${pageId}`),
			);
			return blocks.find((block) => block.id === alphaId)?.content.text;
		})
		.toBe("Alpha typing");
	await expect(alpha).toBeFocused();
	await page.close();
});

test("shows what another tab is typing before it leaves the block", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime drafts");
	await createTextBlock(owner, pageId, "Alpha");
	await createTextBlock(owner, pageId, "Bravo");

	const writer = await openJoined(owner, pageId);
	const reader = await openJoined(owner, pageId);
	const writerAlpha = writer.locator("[data-page-block-editor] textarea").nth(0);
	const readerEditors = reader.locator("[data-page-block-editor] textarea");

	await readerEditors.nth(1).click();
	await reader.keyboard.press("End");
	await reader.keyboard.type(" mine");

	await writerAlpha.click();
	await writer.keyboard.press("End");
	await writer.keyboard.type(" live");

	await expect(readerEditors.nth(0)).toHaveValue("Alpha live", { timeout: PUSH_DEADLINE_MS });
	await expect(reader.getByRole("status").filter({ hasText: /is typing|đang gõ/ })).toBeVisible();
	await expect(readerEditors.nth(1)).toHaveValue("Bravo mine");
	await expect(readerEditors.nth(1)).toBeFocused();
	await expect(writerAlpha).toBeFocused();
	await writer.close();
	await reader.close();
});
