import { createPage, expect, readData, test } from "../support/fixtures";

test("lets a Viewer read a shared page but not edit it", async ({
	owner,
	viewer,
}) => {
	const title = `Shared page ${Date.now()}`;
	const content = "Only the owner can change this";
	const pageId = await createPage(owner, title);
	const block = await readData<{ id: string }>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, type: "TEXT", content: { text: content } },
		}),
	);
	expect((await viewer.api.get(`page/${pageId}`)).status()).toBe(403);

	const ownerPage = await owner.context.newPage();
	await ownerPage.goto(`/page/${pageId}`);
	await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
	const dialog = ownerPage.getByRole("dialog");
	await dialog
		.getByRole("textbox", { name: "Search people by name or email" })
		.fill(viewer.username);
	await dialog
		.getByRole("button", { name: new RegExp(`^${viewer.username}`) })
		.click();
	await expect(
		dialog.getByRole("combobox", { name: "New share access level" }),
	).toHaveText("Can view");
	const shared = ownerPage.waitForResponse(
		(response) =>
			response.request().method() === "POST" &&
			response.url().endsWith(`/page-shares/page/${pageId}`),
	);
	await dialog.getByRole("button", { name: "Share", exact: true }).click();
	expect((await shared).ok()).toBe(true);
	await ownerPage.close();

	const viewerPage = await viewer.context.newPage();
	await viewerPage.goto(`/page/${pageId}`);
	await expect(
		viewerPage.getByRole("heading", { name: title, level: 1 }),
	).toBeVisible();
	await expect(viewerPage.getByText(content)).toBeVisible();
	await expect(
		viewerPage.getByRole("textbox", { name: "Page title" }),
	).toHaveCount(0);
	await expect(
		viewerPage.getByRole("button", { name: /^(Add block|Block actions)$/ }),
	).toHaveCount(0);
	await expect(viewerPage.locator("[contenteditable=true]")).toHaveCount(0);
	await viewerPage.close();

	for (let attempt = 0; attempt < 2; attempt += 1) {
		const pageEdit = await viewer.api.patch(`page/${pageId}`, {
			data: { title: "Changed by the Viewer" },
		});
		expect(pageEdit.status()).toBe(403);
	}
	const blockEdit = await viewer.api.patch(`pageBlock/${block.id}`, {
		data: { content: { text: "Changed by the Viewer" } },
	});
	expect(blockEdit.status()).toBe(403);

	const savedPage = await readData<{ title: string }>(
		await owner.api.get(`page/${pageId}`),
	);
	const savedBlock = await readData<{ content: { text: string } }>(
		await owner.api.get(`pageBlock/${block.id}`),
	);
	expect(savedPage.title).toBe(title);
	expect(savedBlock.content.text).toBe(content);
});
