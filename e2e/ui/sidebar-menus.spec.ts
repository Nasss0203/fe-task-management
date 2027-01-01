import { randomUUID } from "node:crypto";

import { API_URL } from "../support/environment";
import { createPage, expect, readData, test } from "../support/fixtures";

test("keeps every action of a long workspace menu reachable", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.route(`${API_URL}/workspaces`, async (route) => {
		if (route.request().method() !== "GET") return route.continue();
		const response = await route.fetch();
		const body = (await response.json()) as { data: { id: string }[] };
		const extra = Array.from({ length: 30 }, (_, index) => ({
			...body.data[0],
			id: randomUUID(),
			plan: undefined,
			name: `Extra workspace ${index + 1}`,
		}));
		await route.fulfill({
			response,
			json: { ...body, data: [...body.data, ...extra] },
		});
	});
	await page.setViewportSize({ width: 1280, height: 600 });
	await page.goto("/dashboard");
	await page.locator("[data-tour='workspace-menu']").click();

	const item = (name: string) => page.getByRole("menuitem", { name, exact: true });
	const actions = [item("New workspace"), item("Log out")];
	const last = item("Extra workspace 30 workspace Extra workspace 30");
	for (const action of actions) await expect(action).toBeInViewport({ ratio: 1 });
	await expect(last).not.toBeInViewport();
	await expect(item("Add account")).toHaveCount(0);

	await page.getByRole("menuitem", { name: /Extra workspace 1$/ }).hover();
	await page.mouse.wheel(0, 3_000);
	await expect(last).toBeInViewport({ ratio: 1 });
	for (const action of actions) await expect(action).toBeInViewport({ ratio: 1 });

	await page.setViewportSize({ width: 1280, height: 320 });
	await actions[1].scrollIntoViewIfNeeded();
	await expect(actions[1]).toBeInViewport({ ratio: 1 });

	await page.setViewportSize({ width: 1280, height: 600 });
	await actions[0].click();
	await expect(page.getByRole("dialog")).toBeVisible();
	await page.close();
});

test("opens the copy after duplicating a page from the sidebar", async ({ owner }) => {
	const title = `Duplicate me ${Date.now()}`;
	const sourceId = await createPage(owner, title);
	const page = await owner.context.newPage();
	await page.goto(`/page/${sourceId}`);

	const row = page
		.locator('[data-sidebar="sidebar"]')
		.getByRole("button", { name: title, exact: true });
	await row.hover();
	await row
		.locator("xpath=ancestor::*[.//button[@aria-label='More page actions']][1]")
		.getByRole("button", { name: "More page actions" })
		.click();
	await page.getByRole("menuitem", { name: "Duplicate" }).click();

	await expect(page).not.toHaveURL(new RegExp(sourceId));
	await expect(page).toHaveURL(/\/page\/[0-9a-f-]{36}$/);
	const copyId = new URL(page.url()).pathname.split("/").pop() ?? "";
	const copy = await readData<{ title: string }>(
		await owner.api.get(`page/${copyId}`),
	);
	await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue(
		copy.title,
	);
	await page.close();
});

test("names the All option on the trash filters", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await page.getByRole("button", { name: "Trash" }).click();
	const filter = page.getByRole("button", { name: /^In:/ });

	await expect(filter).toHaveText("In: All");
	await filter.click();
	await page.getByRole("menuitemradio", { name: "Private" }).click();
	await expect(filter).toHaveText("In: Private");
	await filter.click();
	await page.getByRole("menuitemradio", { name: "All" }).click();
	await expect(filter).toHaveText("In: All");
	await page.close();
});
