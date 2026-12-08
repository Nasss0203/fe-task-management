import type { WebSocket } from "@playwright/test";
import { createPage, expect, readData, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;

test("shows a page created or renamed elsewhere in the sidebar without reloading", async ({
	owner,
}) => {
	test.setTimeout(120_000);
	const page = await owner.context.newPage();
	const treeFrames: string[] = [];

	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(owner.workspaceId)) {
					resolve();
				}
			});
			socket.on("framereceived", ({ payload }) => {
				const frame = String(payload);
				if (frame.includes('"page.tree-changed"')) {
					treeFrames.push(frame);
				}
			});
		});
	});

	await page.goto("/dashboard");
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);

	const title = `Realtime page ${Date.now()}`;
	const pageId = await createPage(owner, title);
	const sidebar = page.locator("[data-sidebar=sidebar]").first();

	await expect(sidebar.getByText(title, { exact: true })).toBeVisible({
		timeout: PUSH_DEADLINE_MS,
	});
	expect(treeFrames[0]).toContain(`"room":"workspace:${owner.workspaceId}"`);

	const renamed = `${title} renamed`;
	await readData(
		await owner.api.patch(`page/${pageId}`, { data: { title: renamed } }),
	);

	await expect(sidebar.getByText(renamed, { exact: true })).toBeVisible({
		timeout: PUSH_DEADLINE_MS,
	});

	await page.close();
});
