import type { Page } from "@playwright/test";
import { type Account, expect, readData, test } from "../support/fixtures";

async function openSlackConnections(page: Page, owner: Account) {
	const workspaces = await readData<{ id: string; name: string }[]>(
		await owner.api.get("workspaces"),
	);
	const workspace = workspaces.find((item) => item.id === owner.workspaceId);
	expect(workspace).toBeDefined();

	await page.goto("/dashboard");
	await page
		.getByRole("button", { name: `${workspace?.name} workspace` })
		.click();
	await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("button", { name: "Connections", exact: true }).click();
	return dialog;
}

async function clickConnectSlack(page: Page, owner: Account) {
	const dialog = await openSlackConnections(page, owner);
	const slackRequest = page.waitForRequest((request) =>
		request.url().startsWith("https://slack.com/oauth/v2/authorize"),
	);
	await dialog.getByRole("button", { name: "Connect", exact: true }).click();
	const url = new URL((await slackRequest).url());
	await page.waitForURL(/^https:\/\/slack\.com\//);
	return url;
}

test("sends the owner to Slack OAuth with a fresh state on every Connect", async ({
	owner,
}) => {
	const page = await owner.context.newPage();
	await page.route("https://slack.com/**", (route) =>
		route.fulfill({ status: 200, contentType: "text/html", body: "" }),
	);

	const first = await clickConnectSlack(page, owner);
	expect(first.origin + first.pathname).toBe(
		"https://slack.com/oauth/v2/authorize",
	);
	expect(first.searchParams.get("client_id")).toBeTruthy();
	expect(first.searchParams.get("redirect_uri")).toBeTruthy();
	expect(first.searchParams.get("state")).toBeTruthy();

	const second = await clickConnectSlack(page, owner);
	expect(second.origin + second.pathname).toBe(
		"https://slack.com/oauth/v2/authorize",
	);
	expect(second.searchParams.get("state")).toBeTruthy();
	expect(second.searchParams.get("state")).not.toBe(
		first.searchParams.get("state"),
	);
	await page.close();
});
