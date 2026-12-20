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


test("refreshes comment counts and page discussions after API writes", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime comments");
	const blockId = await createTextBlock(owner, pageId, "Comment target");
	const page = await openJoined(owner, pageId);
	const discussion = page.getByRole("region", { name: "Page comments" });
	await expect(discussion).toBeVisible();
	const count = page.getByRole("button", { name: "1 comments", exact: true });
	await expect(count).toHaveCount(0);

	await readData(await owner.api.post(`pageBlock/${blockId}/comments`, {
		data: { body: "A block comment from the API" },
	}));
	await expect(count).toBeVisible({ timeout: PUSH_DEADLINE_MS });

	const body = "A page comment from the API";
	await readData(await owner.api.post(`page/${pageId}/comments`, { data: { body } }));
	await expect(discussion.getByText(body, { exact: true })).toBeVisible({
		timeout: PUSH_DEADLINE_MS,
	});
	await page.close();
});
