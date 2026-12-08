import type { WebSocket } from "@playwright/test";
import { expect, readData, test } from "../support/fixtures";

const NAMESPACE_CONNECTED = "40/realtime,";
const REALTIME_EVENT_FRAME = '42/realtime,["event",';
const PUSH_DEADLINE_MS = 10_000;

test("updates the invitee's Inbox badge as soon as a notification is created", async ({
	owner,
	viewer,
}) => {
	test.setTimeout(120_000);
	const page = await viewer.context.newPage();
	const notificationFrames: string[] = [];

	const connected = new Promise<void>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			socket.on("framereceived", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(NAMESPACE_CONNECTED)) {
					resolve();
				}
				if (
					frame.startsWith(REALTIME_EVENT_FRAME) &&
					frame.includes('"notification.created"')
				) {
					notificationFrames.push(frame);
				}
			});
		});
	});

	await page.goto("/dashboard");
	await connected;

	const unreadBefore = await readData<{ count: number }>(
		await viewer.api.get(
			`notifications/unread-count?workspaceId=${viewer.workspaceId}`,
		),
	);
	const badge = page.locator('a[data-nav-action="inbox"] span.ml-auto');
	if (unreadBefore.count > 0) {
		await expect(badge).toHaveText(String(unreadBefore.count));
	} else {
		await expect(badge).toHaveCount(0);
	}

	await readData(
		await owner.api.post(`workspace-invites/${owner.workspaceId}/members`, {
			data: {
				role_name: "MEMBER",
				recipients: [
					{ type: "USER", user_id: viewer.id, email: viewer.email },
				],
			},
		}),
	);

	await expect(badge).toHaveText(String(unreadBefore.count + 1), {
		timeout: PUSH_DEADLINE_MS,
	});
	expect(notificationFrames).toHaveLength(1);
	expect(notificationFrames[0]).toContain(`"room":"user:${viewer.id}"`);

	await page.close();
});
