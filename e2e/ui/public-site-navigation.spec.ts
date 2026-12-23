import { API_URL, APP_URL, runBackendScript } from "../support/environment";
import { type Account, createPage, expect, readData, test } from "../support/fixtures";

const siteAddresses = [
	{ kind: "path", rootOf: (subdomain: string) => `${APP_URL}/public/${subdomain}` },
	{ kind: "subdomain", rootOf: (subdomain: string) => APP_URL.replace("localhost", `${subdomain}.localhost`) },
];

async function addText(owner: Account, pageId: string, text: string) {
	await readData(await owner.api.post("pageBlock", {
		data: { page_id: pageId, type: "TEXT", content: { text }, style_config: {}, data_config: {} },
	}));
}

for (const { kind, rootOf } of siteAddresses) {
	test(`opens subpages from the sidebar, the breadcrumb and the content on a ${kind} site address`, async ({ owner, browser }) => {
		const rootId = await createPage(owner, "Thesis");
		const { id: chapterId } = await readData<{ id: string }>(await owner.api.post("page", {
			data: { title: "Chapter", workspace_id: owner.workspaceId, parent_page_id: rootId },
		}));
		await readData(await owner.api.post("page", {
			data: { title: "Section", workspace_id: owner.workspaceId, parent_page_id: chapterId },
		}));
		await addText(owner, rootId, `[Read the chapter](${APP_URL}/page/${chapterId})`);
		await addText(owner, rootId, `@[page](page:${chapterId})`);
		const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
		expect(setup.status, setup.stderr).toBe(0);
		const { subdomain } = await readData<{ subdomain: string }>(
			await owner.api.post(`page/${rootId}/publication`, { data: { include_descendants: true } }),
		);

		const root = rootOf(subdomain);
		const guest = await browser.newContext({ locale: "en-US" });
		await guest.route(`${API_URL}/public/sites/**`, async (route) => {
			const response = await route.fetch({ headers: { ...route.request().headers(), origin: APP_URL } });
			await route.fulfill({
				response,
				headers: { ...response.headers(), "access-control-allow-origin": new URL(root).origin },
			});
		});
		const page = await guest.newPage();
		page.setDefaultTimeout(10_000);
		await page.goto(root);
		const tree = page.getByTestId("public-nav-tree");
		const title = page.getByRole("heading", { level: 1 });

		await tree.getByRole("treeitem", { name: "Chapter" }).click();
		await expect(title).toHaveText("Chapter");
		await expect(page).toHaveURL(`${root}/chapter`);

		await tree.getByRole("button", { name: "Expand Chapter" }).click();
		await tree.getByRole("treeitem", { name: "Section" }).click();
		await expect(title).toHaveText("Section");
		await page.reload();
		await expect(title).toHaveText("Section");

		await page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Chapter" }).click();
		await expect(title).toHaveText("Chapter");
		await page.getByTestId("public-site-title").click();
		await expect(title).toHaveText("Thesis");

		for (const name of ["Read the chapter", "Chapter"]) {
			await page.getByTestId("public-block-list").getByRole("link", { name, exact: true }).click();
			await expect(title).toHaveText("Chapter");
			await expect(page).toHaveURL(`${root}/chapter`);
			await page.goBack();
			await expect(title).toHaveText("Thesis");
		}
		await guest.unrouteAll({ behavior: "ignoreErrors" });
		await guest.close();
	});
}

test("keeps members who edit on the site inside the site", async ({ owner }) => {
	const rootId = await createPage(owner, "Handbook");
	const { id: chapterId } = await readData<{ id: string }>(await owner.api.post("page", {
		data: { title: "Chapter", workspace_id: owner.workspaceId, parent_page_id: rootId },
	}));
	await addText(owner, rootId, `[Read the chapter](${APP_URL}/page/${chapterId})`);
	await addText(owner, rootId, `@[page](page:${chapterId})`);
	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { site_id, subdomain } = await readData<{ site_id: string; subdomain: string }>(
		await owner.api.post(`page/${rootId}/publication`, { data: { include_descendants: true } }),
	);
	await readData(await owner.api.patch(`page/${rootId}/publication/settings`, {
		params: { site_id },
		data: { allow_updates: true },
	}));

	const page = await owner.context.newPage();
	page.setDefaultTimeout(10_000);
	await page.goto(`/public/${subdomain}`);
	for (const name of ["Read the chapter", "Chapter"]) {
		await page.locator("[data-page-block-editor]").getByRole("link", { name, exact: true }).click();
		await expect(page).toHaveURL(`${APP_URL}/public/${subdomain}/chapter`);
		await page.goBack();
	}
	await page.goto(`/page/${rootId}`);
	await expect(page.locator("[data-page-block-editor]").getByRole("link", { name: "Read the chapter" }))
		.toHaveAttribute("href", `${APP_URL}/page/${chapterId}`);
	await page.close();
});
