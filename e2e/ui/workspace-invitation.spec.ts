import { APP_URL } from "../support/environment";
import { expect, readData, registerAccount, test } from "../support/fixtures";

test("opens an invitation link while signed out, signs in and joins the workspace", async ({
	owner,
	browser,
}) => {
	const invitee = await registerAccount("invitee");
	const invite = await readData<{ invite_url: string }>(
		await owner.api.post(`workspace-invites/${owner.workspaceId}/link`, {
			data: { role_name: "MEMBER", max_uses: 1 },
		}),
	);
	const { pathname, search } = new URL(invite.invite_url);
	const invitationPath = `${pathname}${search}`;
	const isMember = async () => {
		const members = await owner.api.get(
			`workspace-members/${owner.workspaceId}/members`,
		);
		expect(members.ok()).toBe(true);
		return (await members.text()).includes(invitee.id);
	};

	const context = await browser.newContext({ baseURL: APP_URL, locale: "en-US" });
	const page = await context.newPage();

	await page.goto(invitationPath);
	await expect(page).toHaveURL(
		`${APP_URL}/sign-in?next=${encodeURIComponent(invitationPath)}`,
	);
	await page.getByLabel("Email or username").fill(invitee.email);
	await page.getByLabel("Password", { exact: true }).fill(invitee.password);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();

	await expect(page).toHaveURL(`${APP_URL}${invitationPath}`);
	await expect(
		page.getByRole("heading", { name: "You have been invited to a workspace" }),
	).toBeVisible();
	expect(await isMember()).toBe(false);

	await page.getByRole("button", { name: "Accept", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: "You joined the workspace" }),
	).toBeVisible();
	expect(await isMember()).toBe(true);

	await context.close();
});
