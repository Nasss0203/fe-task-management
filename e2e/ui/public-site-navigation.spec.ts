import { API_URL, APP_URL, runBackendScript } from "../support/environment";
import { createPage, expect, readData, test } from "../support/fixtures";

const siteAddresses = [
	{ kind: "path", rootOf: (subdomain: string) => `${APP_URL}/public/${subdomain}` },
	{ kind: "subdomain", rootOf: (subdomain: string) => APP_URL.replace("localhost", `${subdomain}.localhost`) },
];

for (const { kind, rootOf } of siteAddresses) {
	test(`opens subpages from the sidebar and the breadcrumb on a ${kind} site address`, async ({ owner, browser }) => {
		const rootId = await createPage(owner, "Thesis");
		const { id: chapterId } = await readData<{ id: string }>(await owner.api.post("page", {
			data: { title: "Chapter", workspace_id: owner.workspaceId, parent_page_id: rootId },
		}));
		await readData(await owner.api.post("page", {
			data: { title: "Section", workspace_id: owner.workspaceId, parent_page_id: chapterId },
		}));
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
		await guest.close();
	});
}
