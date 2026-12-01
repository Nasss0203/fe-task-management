import type { Page } from "@playwright/test";
import { createPage, expect, test } from "../support/fixtures";

async function saveName(page: Page, value: string) {
	const name = page.getByRole("table").getByRole("textbox", { name: "Name" });
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" &&
			response.url().includes("/database-rows/"),
	);
	await name.fill(value);
	await name.blur();
	expect((await saved).ok()).toBe(true);
}

test("adds and edits a row, then keeps it in another view after a reload", async ({
	owner,
}) => {
	const page = await owner.context.newPage();
	const pageId = await createPage(owner, "Database page");

	await page.goto(`/page/${pageId}`);
	await page.getByRole("button", { name: "Press '/' for commands" }).click();
	await page.getByRole("option", { name: /^Table view/ }).click();
	await page.getByRole("button", { name: "New row" }).click();
	await saveName(page, "First name");
	await saveName(page, "Edited name");

	await page.getByRole("button", { name: "Add a view" }).click();
	await page.getByRole("textbox", { name: "View name" }).fill("Task list");
	await page.getByRole("button", { name: /^List A clean/ }).click();
	const listTab = page.getByRole("button", { name: "Task list", exact: true });
	await expect(listTab).toBeVisible();
	await expect(page.getByRole("table")).toHaveCount(0);
	await expect(page.getByText("Edited name")).toBeVisible();

	await page.reload();

	await listTab.click();
	await expect(page.getByRole("table")).toHaveCount(0);
	await expect(page.getByText("Edited name")).toBeVisible();

	await page.getByRole("button", { name: "Table", exact: true }).click();
	const names = page.getByRole("table").getByRole("textbox", { name: "Name" });
	await expect(names).toHaveCount(1);
	await expect(names).toHaveValue("Edited name");
	await page.close();
});
