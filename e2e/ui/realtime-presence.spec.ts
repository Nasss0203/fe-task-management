import type { Page } from "@playwright/test";

import { type Account, createPage, expect, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;

async function openJoined(account: Account, pageId: string): Promise<Page> {
	const page = await account.context.newPage();
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(`presence:${pageId}`)) {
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

test("shows other page readers and removes a viewer after their last tab closes", async ({ owner, viewer }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Realtime presence");
	const ownerPage = await openJoined(owner, pageId);
	await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
	const dialog = ownerPage.getByRole("dialog");
	await dialog.getByRole("textbox", { name: "Search people by name or email" }).fill(viewer.username);
	await dialog.getByRole("button", { name: new RegExp("^" + viewer.username) }).click();
	const shared = ownerPage.waitForResponse((response) =>
		response.request().method() === "POST" && response.url().endsWith("/page-shares/page/" + pageId),
	);
	await dialog.getByRole("button", { name: "Share", exact: true }).click();
	expect((await shared).ok()).toBe(true);
	await ownerPage.keyboard.press("Escape");

	const viewerAvatar = ownerPage.getByRole("img", { name: viewer.username, exact: true });
	await expect(viewerAvatar).toHaveCount(0);

	const first = await openJoined(viewer, pageId);
	await expect(viewerAvatar).toBeVisible({ timeout: PUSH_DEADLINE_MS });
	await expect(first.getByRole("img", { name: owner.username, exact: true })).toBeVisible({
		timeout: PUSH_DEADLINE_MS,
	});

	const second = await openJoined(viewer, pageId);
	await expect(viewerAvatar).toHaveCount(1);
	await first.goto("about:blank");
	await first.close();
	await expect(viewerAvatar).toBeVisible({ timeout: PUSH_DEADLINE_MS });

	await second.goto("about:blank");
	await second.close();
	await expect(viewerAvatar).toHaveCount(0, { timeout: PUSH_DEADLINE_MS });
	await ownerPage.close();
});
