import type { Page, WebSocket } from "@playwright/test";

import { type Account, createPage, expect, readData, test } from "../support/fixtures";

const JOIN_FRAME = '42/realtime,["join",';
const JOIN_SETTLE_MS = 2_000;
const PUSH_DEADLINE_MS = 10_000;
const SILENCE_MS = 5_000;

type Frames = { received: string[] };

async function openDashboard(account: Account, room: string) {
	const page = await account.context.newPage();
	const frames: Frames = { received: [] };
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(room)) resolve();
			});
			socket.on("framereceived", ({ payload }) => {
				frames.received.push(String(payload));
			});
		});
	});
	await page.goto("/dashboard");
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);
	return { page, frames };
}

async function addMember(owner: Account, member: Account) {
	await readData(
		await owner.api.post(`workspace-members/${owner.workspaceId}/members`, {
			data: { user_id: member.id, role_name: "MEMBER" },
		}),
	);
}

async function removeMember(owner: Account, member: Account) {
	await readData(
		await owner.api.delete(
			`workspace-members/${owner.workspaceId}/members/${member.id}`,
		),
	);
}

function treeFramesFor(frames: Frames, workspaceId: string) {
	return frames.received.filter(
		(frame) =>
			frame.includes('"page.tree-changed"') &&
			frame.includes(`"room":"workspace:${workspaceId}"`),
	);
}

test("refreshes the workspace of a member whose role was changed elsewhere", async ({
	owner,
	viewer,
}) => {
	test.setTimeout(120_000);
	await addMember(owner, viewer);
	await readData(await viewer.api.patch(`workspaces/${viewer.workspaceId}/select`));
	const { page, frames } = await openDashboard(viewer, `workspace:${viewer.workspaceId}`);

	const refetched = page.waitForRequest(
		(request) =>
			request.method() === "GET" && new URL(request.url()).pathname.endsWith("/workspaces"),
		{ timeout: PUSH_DEADLINE_MS },
	);
	await readData(
		await owner.api.patch(
			`workspace-members/${owner.workspaceId}/members/${viewer.id}`,
			{ data: { role_name: "OWNER" } },
		),
	);

	await refetched;
	expect(
		frames.received.some(
			(frame) =>
				frame.includes('"workspace.changed"') &&
				frame.includes(`"room":"user:${viewer.id}"`),
		),
	).toBe(true);

	await readData(
		await owner.api.patch(
			`workspace-members/${owner.workspaceId}/members/${viewer.id}`,
			{ data: { role_name: "MEMBER" } },
		),
	);
	await removeMember(owner, viewer);
	await page.close();
});

test("stops sending workspace events to a member who was removed", async ({
	owner,
	viewer,
}) => {
	test.setTimeout(120_000);
	await addMember(owner, viewer);
	await readData(await viewer.api.patch(`workspaces/${owner.workspaceId}/select`));
	const { page, frames } = await openDashboard(viewer, `workspace:${owner.workspaceId}`);

	await createPage(owner, `Before removal ${Date.now()}`);
	await expect
		.poll(() => treeFramesFor(frames, owner.workspaceId).length, {
			timeout: PUSH_DEADLINE_MS,
		})
		.toBeGreaterThan(0);

	await removeMember(owner, viewer);
	await expect
		.poll(
			() =>
				frames.received.some(
					(frame) =>
						frame.includes('"workspace.changed"') &&
						frame.includes(`"room":"user:${viewer.id}"`),
				),
			{ timeout: PUSH_DEADLINE_MS },
		)
		.toBe(true);
	const seenBefore = treeFramesFor(frames, owner.workspaceId).length;

	await createPage(owner, `After removal ${Date.now()}`);
	await page.waitForTimeout(SILENCE_MS);

	expect(treeFramesFor(frames, owner.workspaceId)).toHaveLength(seenBefore);
	await readData(await viewer.api.patch(`workspaces/${viewer.workspaceId}/select`));
	await page.close();
});

async function openShareDialog(account: Account, pageId: string): Promise<Page> {
	const page = await account.context.newPage();
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(`page:${pageId}`)) resolve();
			});
		});
	});
	await page.goto(`/page/${pageId}`);
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);
	await page.getByRole("button", { name: "Share", exact: true }).click();
	return page;
}

test("shows a share made in another tab in the open share dialog", async ({
	owner,
	viewer,
}) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, `Realtime share ${Date.now()}`);
	const page = await openShareDialog(owner, pageId);
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByText(viewer.username)).toHaveCount(0);

	await readData(
		await owner.api.post(`page-shares/page/${pageId}`, {
			data: { user_id: viewer.id, access_level: "VIEWER" },
		}),
	);

	await expect(dialog.getByText(viewer.username).first()).toBeVisible({
		timeout: PUSH_DEADLINE_MS,
	});
	await page.close();
});

async function openPageWithFrames(account: Account, pageId: string) {
	const page = await account.context.newPage();
	const frames: Frames = { received: [] };
	const joined = new Promise<void>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			socket.on("framesent", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(JOIN_FRAME) && frame.includes(`presence:${pageId}`)) resolve();
			});
			socket.on("framereceived", ({ payload }) => {
				frames.received.push(String(payload));
			});
		});
	});
	await page.goto(`/page/${pageId}`);
	await joined;
	await page.waitForTimeout(JOIN_SETTLE_MS);
	return { page, frames };
}

function draftFramesWith(frames: Frames, text: string) {
	return frames.received.filter(
		(frame) => frame.includes('"page.block-draft"') && frame.includes(text),
	);
}

test("stops relaying typed text to a member removed while the page is open", async ({
	owner,
	viewer,
}) => {
	test.setTimeout(120_000);
	await addMember(owner, viewer);
	await readData(await viewer.api.patch(`workspaces/${owner.workspaceId}/select`));
	const pageId = await createPage(owner, `Realtime removal ${Date.now()}`);
	await readData(
		await owner.api.post("pageBlock", {
			data: {
				page_id: pageId,
				type: "TEXT",
				content: { text: "Alpha" },
				style_config: {},
				data_config: {},
			},
		}),
	);

	const { page: writer } = await openPageWithFrames(owner, pageId);
	const { page: reader, frames } = await openPageWithFrames(viewer, pageId);
	const editor = writer.locator("[data-page-block-editor] textarea").first();
	await editor.click();
	await writer.keyboard.press("End");
	await writer.keyboard.type(" visible");
	await expect
		.poll(() => draftFramesWith(frames, "visible").length, { timeout: PUSH_DEADLINE_MS })
		.toBeGreaterThan(0);

	await removeMember(owner, viewer);
	await expect
		.poll(
			() =>
				frames.received.some(
					(frame) =>
						frame.includes('"workspace.changed"') &&
						frame.includes(`"room":"user:${viewer.id}"`),
				),
			{ timeout: PUSH_DEADLINE_MS },
		)
		.toBe(true);
	await reader.waitForTimeout(JOIN_SETTLE_MS);

	await editor.click();
	await writer.keyboard.press("End");
	await writer.keyboard.type(" secret");
	await writer.waitForTimeout(SILENCE_MS);

	expect(draftFramesWith(frames, "secret")).toHaveLength(0);
	await readData(await viewer.api.patch(`workspaces/${viewer.workspaceId}/select`));
	await writer.close();
	await reader.close();
});
