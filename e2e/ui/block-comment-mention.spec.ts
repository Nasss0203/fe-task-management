import type { Locator } from "@playwright/test";
import { createPage, expect, test } from "../support/fixtures";

async function expectFullyVisible(listbox: Locator) {
	const lastOption = listbox.getByRole("option").last();
	await expect(lastOption).toBeVisible();
	await listbox.evaluate((list) => {
		list.scrollTop = list.scrollHeight;
	});

	const hitInside = await lastOption.evaluate((option) => {
		const rect = option.getBoundingClientRect();
		const hit = document.elementFromPoint(
			rect.left + rect.width / 2,
			rect.top + rect.height / 2,
		);
		return hit !== null && option.contains(hit);
	});

	expect(hitInside).toBe(true);
}

test("shows the whole mention list in a block comment and picks with keyboard and mouse", async ({
	owner,
}) => {
	const targetTitle = `Mention target ${Date.now()}`;
	await createPage(owner, targetTitle);

	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await page.getByRole("button", { name: "New page" }).click();
	const dialog = page.getByRole("dialog", { name: "Create page" });
	await dialog
		.getByRole("textbox", { name: "New page" })
		.fill(`Block comments ${Date.now()}`);
	await dialog.getByRole("button", { name: "Open as full page" }).click();
	await expect(page).toHaveURL(/\/page\/[0-9a-f-]{36}$/);

	await page.getByRole("button", { name: "Press '/' for commands" }).click();
	await page.getByRole("option", { name: /^Text/ }).click();
	const blockText = "Block with comments";
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" &&
			response.url().includes("/pageBlock/") &&
			(response.request().postData() ?? "").includes(blockText),
	);
	await page
		.getByRole("combobox", { name: "Type '/' for commands" })
		.fill(blockText);
	await page.getByRole("textbox", { name: "Page title" }).click();
	expect((await saved).ok()).toBe(true);

	await page.getByText(blockText).hover();
	await page.getByRole("button", { name: "Comment on block" }).click();

	const composer = page.getByRole("combobox", { name: "Add a comment…" });
	const listbox = page.getByRole("listbox", {
		name: "Mention a person, page or database",
	});

	await composer.pressSequentially("@");
	await expect(listbox.getByRole("option", { name: targetTitle })).toBeVisible();
	await expectFullyVisible(listbox);
	await page.screenshot({ path: test.info().outputPath("mention-list.png") });

	await composer.press("ArrowDown");
	await composer.press("Enter");
	await expect(listbox).toBeHidden();
	await expect(composer).toHaveValue(/^@\S.* $/);

	await composer.pressSequentially("@Mention");
	await listbox.getByRole("option", { name: targetTitle }).click();
	await expect(listbox).toBeHidden();
	await expect(composer).toHaveValue(new RegExp(`@${targetTitle} $`));
	await expect(composer).toBeFocused();

	await page.close();
});
