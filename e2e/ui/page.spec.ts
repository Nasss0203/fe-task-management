import { expect, test } from "../support/fixtures";

test("creates a page and keeps its title and content after a reload", async ({
	owner,
}) => {
	const page = await owner.context.newPage();
	const title = `Page ${Date.now()}`;
	const content = "Content saved by the E2E test";

	await page.goto("/dashboard");
	await page.getByRole("button", { name: "New page" }).click();
	const dialog = page.getByRole("dialog", { name: "Create page" });
	await dialog.getByRole("textbox", { name: "New page" }).fill(title);
	await dialog.getByRole("button", { name: "Open as full page" }).click();

	await expect(page).toHaveURL(/\/page\/[0-9a-f-]{36}$/);
	await page.getByRole("button", { name: "Press '/' for commands" }).click();
	await expect(
		page.getByRole("combobox", { name: "Type '/' for commands" }),
	).toBeFocused();
	await expect(page.getByRole("option")).toHaveCount(0);
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" &&
			response.url().includes("/pageBlock/") &&
			(response.request().postData() ?? "").includes(content),
	);
	await page
		.getByRole("combobox", { name: "Type '/' for commands" })
		.fill(content);
	await page.getByRole("textbox", { name: "Page title" }).click();
	expect((await saved).ok()).toBe(true);

	await page.reload();

	await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue(
		title,
	);
	await expect(page.getByText(content)).toBeVisible();
	await page.close();
});
