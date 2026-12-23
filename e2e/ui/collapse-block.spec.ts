import type { Page } from "@playwright/test";

import { runBackendScript } from "../support/environment";
import { createPage, expect, readData, test } from "../support/fixtures";

async function chooseAction(page: Page, blockId: string, name: string) {
	const block = page.locator(`#block-${blockId}`);
	await block.hover();
	await block.getByRole("button", { name: "Block actions" }).first().click();
	const saved = page.waitForResponse((response) => response.request().method() === "PATCH" && response.url().includes(`/pageBlock/${blockId}`));
	await page.getByPlaceholder("Search actions...").fill(name);
	await page.keyboard.press("Enter");
	expect((await saved).ok()).toBe(true);
}

test("collapses a database to its name for everyone and opens it again", async ({ owner, browser, baseURL }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Collapsed database");
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	await page.getByRole("button", { name: "Add block" }).click();
	await page.getByRole("option", { name: /^Board view/ }).click();
	const column = page.getByText("Not started", { exact: true });
	await expect(column).toBeVisible();
	const [block] = await readData<{ id: string }[]>(await owner.api.get(`pageBlock/page/${pageId}`));

	await chooseAction(page, block.id, "Collapse");
	const arrow = page.getByRole("button", { name: "Expand database" });
	await expect(arrow).toBeVisible();
	await expect(column).toHaveCount(0);

	const requests: string[] = [];
	page.on("request", (request) => requests.push(request.url()));
	await page.reload();
	const name = page.getByRole("textbox", { name: "Database name" });
	await expect(name).toHaveValue("Untitled");
	await expect(column).toHaveCount(0);
	await page.waitForTimeout(500);
	expect(requests.filter((url) => /\/databases\/[^/]+\/(rows|views)/.test(url))).toEqual([]);

	const renamed = page.waitForResponse((response) => response.request().method() === "PATCH" && response.url().includes("/databases/"));
	await name.fill("Roadmap");
	await name.press("Enter");
	expect((await renamed).ok()).toBe(true);

	const copy = await readData<{ id: string; is_open: boolean }>(await owner.api.post(`pageBlock/${block.id}/duplicate`));
	expect(copy.is_open).toBe(false);
	expect((await owner.api.delete(`pageBlock/${copy.id}`)).ok()).toBe(true);

	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { subdomain } = await readData<{ subdomain: string }>(await owner.api.post(`page/${pageId}/publication`, { data: { include_descendants: false } }));
	const guest = await browser.newContext({ baseURL, locale: "en-US" });
	const site = await guest.newPage();
	await site.goto(`/public/${subdomain}`);
	await expect(site.getByRole("heading", { name: "Roadmap" })).toBeVisible();
	await expect(site.getByRole("table")).toHaveCount(0);
	await site.getByRole("button", { name: "Expand database" }).click();
	await expect(site.getByRole("table")).toBeVisible();
	await guest.close();

	await page.reload();
	await expect(column).toHaveCount(0);
	const opened = page.waitForResponse((response) => response.request().method() === "PATCH" && response.url().includes(`/pageBlock/${block.id}`));
	await arrow.focus();
	await page.keyboard.press("Enter");
	expect((await opened).ok()).toBe(true);
	await expect(column).toBeVisible();
	await page.reload();
	await expect(column).toBeVisible();
	await chooseAction(page, block.id, "Collapse");
	await chooseAction(page, block.id, "Expand");
	await expect(column).toBeVisible();
	await page.close();
});

test("collapses a diagram and keeps it collapsed in a template and its copy", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Diagram notes");
	const block = await readData<{ id: string }>(
		await owner.api.post("pageBlock", { data: { page_id: pageId, type: "MERMAID", content: { text: "graph TD; Start-->Finish" } } }),
	);
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const drawing = page.locator("svg").filter({ hasText: "Finish" });
	await expect(drawing).toBeVisible();
	await chooseAction(page, block.id, "Collapse");
	const arrow = page.getByRole("button", { name: "Expand diagram" });
	await expect(arrow).toBeVisible();
	await page.reload();
	await expect(arrow).toBeVisible();
	await expect(page.getByText("Mermaid diagram", { exact: true })).toBeVisible();
	await expect(drawing).toHaveCount(0);

	const { template, version } = await readData<{ template: { id: string }; version: { id: string } }>(
		await owner.api.post(`templates/from-page/${pageId}`, { data: { name: "Diagram template" } }),
	);
	const versionPath = `templates/${template.id}/versions/${version.id}`;
	await readData(await owner.api.post(`${versionPath}/publish`));
	await readData(await owner.api.post(`${versionPath}/use`, { data: { workspace_id: owner.workspaceId } }));
	const pages = await readData<{ id: string; title: string }[]>(await owner.api.get(`page/workspace/${owner.workspaceId}`));
	const used = pages.find((item) => item.id !== pageId && item.title.startsWith("Diagram"));
	const [copied] = await readData<{ type: string; is_open: boolean }[]>(await owner.api.get(`pageBlock/page/${used!.id}`));
	expect(copied).toMatchObject({ type: "MERMAID", is_open: false });

	await arrow.click();
	await expect(drawing).toBeVisible();
	await page.close();
});
