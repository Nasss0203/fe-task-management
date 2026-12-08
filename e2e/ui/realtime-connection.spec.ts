import type { WebSocket } from "@playwright/test";
import { API_URL } from "../support/environment";
import { expect, test } from "../support/fixtures";

const NAMESPACE_CONNECTED = "40/realtime,";
const NAMESPACE_REFUSED = "44/realtime,";

test("opens an authenticated realtime socket and tags later API calls with its id", async ({
	owner,
}) => {
	test.setTimeout(90_000);
	const page = await owner.context.newPage();
	const socketUrls: string[] = [];
	const refusals: string[] = [];

	const connected = new Promise<string>((resolve) => {
		page.on("websocket", (socket: WebSocket) => {
			if (!socket.url().includes("/socket.io/")) {
				return;
			}
			socketUrls.push(socket.url());
			socket.on("framereceived", ({ payload }) => {
				const frame = String(payload);
				if (frame.startsWith(NAMESPACE_REFUSED)) {
					refusals.push(frame);
				}
				if (frame.startsWith(NAMESPACE_CONNECTED)) {
					resolve(
						(
							JSON.parse(frame.slice(NAMESPACE_CONNECTED.length)) as {
								sid: string;
							}
						).sid,
					);
				}
			});
		});
	});

	await page.goto("/dashboard");

	const socketId = await Promise.race([
		connected,
		page.waitForTimeout(30_000).then(() => null),
	]);

	expect(refusals).toEqual([]);
	expect(socketId, `sockets opened: ${socketUrls.join(", ")}`).toBeTruthy();
	expect(
		socketUrls.every(
			(url) =>
				new URL(url).origin.replace(/^ws/, "http") === new URL(API_URL).origin,
		),
	).toBe(true);

	const tagged = await page.waitForRequest(
		(request) =>
			request.url().startsWith(API_URL) &&
			request.headers()["x-socket-id"] === socketId,
		{ timeout: 45_000 },
	);
	const response = await tagged.response();
	expect(response?.ok()).toBe(true);

	await page.close();
});
