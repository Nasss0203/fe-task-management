import type { Page } from "@playwright/test";

import { createPage, expect, test } from "../support/fixtures";

async function expectReadyBoard(page: Page) {
	for (const name of ["Not started", "In progress", "Done"]) {
		await expect(page.getByText(name, { exact: true })).toBeVisible();
	}
	await expect(page.getByRole("button", { name: "Add Status property" })).toHaveCount(0);
}

test("shows the Status columns right after creating a board", async ({ owner }) => {
	const page = await owner.context.newPage();

	await page.goto(`/page/${await createPage(owner, "Board from the plus button")}`);
	await page.getByRole("button", { name: "Add block" }).click();
	await page.getByRole("option", { name: /^Board view/ }).click();
	await expectReadyBoard(page);

	await page.goto(`/page/${await createPage(owner, "Board from a slash")}`);
	await page.getByRole("button", { name: "Press '/' for commands" }).click();
	await page.getByRole("combobox", { name: "Type '/' for commands" }).pressSequentially("/");
	await page.getByRole("option", { name: /^Board view/ }).click();
	await expectReadyBoard(page);
	await page.reload();
	await expectReadyBoard(page);
	await page.close();
});
