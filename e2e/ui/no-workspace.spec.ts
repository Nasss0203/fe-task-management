import { createPage, expect, readData, test } from "../support/fixtures";

test("gives a guest removed from the last workspace a way back in", async ({
	owner,
	outsider,
}) => {
	test.setTimeout(120_000);
	const newWorkspaceName = `Fresh start ${Date.now()}`;
	const { name: ownWorkspaceName } = await readData<{ name: string }>(
		await outsider.api.get(`workspaces/${outsider.workspaceId}`),
	);
	const { name: ownerWorkspaceName } = await readData<{ name: string }>(
		await owner.api.get(`workspaces/${owner.workspaceId}`),
	);
	const removeOutsider = async () => {
		const removed = await owner.api.delete(
			`workspace-members/${owner.workspaceId}/members/${outsider.id}`,
		);
		expect(removed.ok()).toBe(true);
	};
	const pageId = await createPage(owner, `Guest page ${Date.now()}`);
	await readData(
		await owner.api.post(`page-shares/page/${pageId}`, {
			data: { user_id: outsider.id, access_level: "VIEWER" },
		}),
	);
	expect(
		(await outsider.api.delete(`workspaces/${outsider.workspaceId}`)).ok(),
	).toBe(true);

	const page = await outsider.context.newPage();
	const emptyDashboard = page.getByRole("heading", {
		name: "You don't have a workspace yet",
	});
	const openMenu = (name: string) =>
		page.getByRole("button", { name: new RegExp(name) }).first().click();

	await page.goto("/dashboard");
	await expect(page.getByText("Shared with me").first()).toBeVisible();
	await page.locator("[data-tour='workspace-menu']").click();
	await expect(page.getByRole("menu").getByText("Guest").first()).toBeVisible();
	await expect(page.getByRole("menuitem", { name: "New workspace" })).toBeVisible();
	await page.keyboard.press("Escape");

	await removeOutsider();
	await expect(emptyDashboard).toBeVisible();
	await openMenu(outsider.email);
	for (const name of ["Settings", "New workspace", "Log out"]) {
		await expect(page.getByRole("menuitem", { name })).toBeVisible();
	}
	await page.keyboard.press("Escape");

	await readData(
		await owner.api.post(`workspace-invites/${owner.workspaceId}/members`, {
			data: {
				role_name: "MEMBER",
				recipients: [
					{ type: "USER", user_id: outsider.id, email: outsider.email },
				],
			},
		}),
	);
	await page.locator("a[data-nav-action='inbox']").click();
	await page.getByRole("button", { name: "Accept", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: ownerWorkspaceName, level: 1 }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	await removeOutsider();
	await expect(emptyDashboard).toBeVisible();

	await page.getByRole("button", { name: "New workspace" }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByLabel(/Workspace name/).fill(newWorkspaceName);
	await dialog.getByRole("button", { name: /^Create/ }).click();
	await expect(
		page.getByRole("heading", { name: newWorkspaceName, level: 1 }),
	).toBeVisible();
	await expect(page.locator("[data-tour='workspace-menu']")).toContainText(
		newWorkspaceName,
	);

	const created = (
		await readData<{ id: string; name: string }[]>(
			await outsider.api.get("workspaces"),
		)
	).find((workspace) => workspace.name === newWorkspaceName);
	expect((await outsider.api.delete(`workspaces/${created?.id}`)).ok()).toBe(true);
	await expect(emptyDashboard).toBeVisible();

	await page
		.getByText(ownWorkspaceName, { exact: true })
		.locator("xpath=ancestor::div[.//button][1]")
		.getByRole("button", { name: "Restore" })
		.click();
	await expect(
		page.getByRole("heading", { name: ownWorkspaceName, level: 1 }),
	).toBeVisible();
	await expect(page.locator("[data-tour='workspace-menu']")).toContainText(
		ownWorkspaceName,
	);
	await page.close();
});
