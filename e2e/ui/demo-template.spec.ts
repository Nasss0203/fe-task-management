import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

const SOURCE_BLOCKS = ["Demo block one", "Demo block two", "Demo block three"];

async function addTextBlocks(owner: Account, pageId: string, texts: string[]) {
	for (const text of texts) {
		await readData(
			await owner.api.post("pageBlock", {
				data: {
					page_id: pageId,
					type: "TEXT",
					content: { text },
					style_config: {},
					data_config: {},
				},
			}),
		);
	}
}

async function createTemplateFromPage(
	owner: Account,
	pageId: string,
	name: string,
) {
	const created = await readData<{
		template: { id: string };
		version: { id: string };
	}>(await owner.api.post(`templates/from-page/${pageId}`, { data: { name } }));
	return { templateId: created.template.id, versionId: created.version.id };
}

async function publishToMarketplace(
	owner: Account,
	templateId: string,
	versionId: string,
) {
	await readData(
		await owner.api.post(`templates/${templateId}/versions/${versionId}/publish`),
	);
	await readData(
		await owner.api.post(`templates/${templateId}/marketplace/publish`, {
			data: { version_id: versionId, offer_type: "FREE" },
		}),
	);
}

async function isInPublicGallery(
	viewer: Account,
	name: string,
	templateId: string,
) {
	const result = await readData<{ items: { id: string }[] }>(
		await viewer.api.get("public/templates", { params: { search: name } }),
	);
	return result.items.some((item) => item.id === templateId);
}

test("lets a Viewer use a published template as a new page in the Viewer's workspace", async ({
	owner,
	viewer,
	outsider,
}) => {
	const name = `Demo template ${Date.now()}`;
	const sourcePageId = await createPage(owner, `Demo source ${Date.now()}`);
	await addTextBlocks(owner, sourcePageId, SOURCE_BLOCKS);
	const { templateId, versionId } = await createTemplateFromPage(
		owner,
		sourcePageId,
		name,
	);
	await publishToMarketplace(owner, templateId, versionId);
	await expect
		.poll(() => isInPublicGallery(viewer, name, templateId))
		.toBe(true);

	const viewerPage = await viewer.context.newPage();
	await viewerPage.goto("/templates");
	await viewerPage.getByRole("link", { name }).click();
	await viewerPage.getByRole("button", { name: "Use template", exact: true }).click();
	const dialog = viewerPage.getByRole("dialog");
	await dialog.getByRole("button", { name: "Use template", exact: true }).click();

	await expect(viewerPage).toHaveURL(/\/page\/[0-9a-f-]{36}$/);
	const newPageId = new URL(viewerPage.url()).pathname.split("/").pop() ?? "";
	for (const text of SOURCE_BLOCKS) {
		await expect(viewerPage.getByText(text, { exact: true })).toBeVisible();
	}
	await viewerPage.close();

	const newPage = await readData<{ workspace_id: string }>(
		await viewer.api.get(`page/${newPageId}`),
	);
	expect(newPage.workspace_id).toBe(viewer.workspaceId);
	expect((await outsider.api.get(`page/${newPageId}`)).status()).toBe(403);
});

test("keeps an unpublished template out of the Viewer's gallery", async ({
	owner,
	viewer,
}) => {
	const name = `Draft template ${Date.now()}`;
	const sourcePageId = await createPage(owner, `Draft source ${Date.now()}`);
	await addTextBlocks(owner, sourcePageId, SOURCE_BLOCKS);
	const { templateId } = await createTemplateFromPage(owner, sourcePageId, name);

	expect(await isInPublicGallery(viewer, name, templateId)).toBe(false);

	const viewerPage = await viewer.context.newPage();
	await viewerPage.goto("/templates");
	await expect(viewerPage.getByRole("heading", { level: 1 })).toBeVisible();
	await expect(viewerPage.getByRole("link", { name })).toHaveCount(0);
	await viewerPage.close();
});
