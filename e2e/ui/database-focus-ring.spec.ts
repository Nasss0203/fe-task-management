import type { Locator } from "@playwright/test";

import { APP_URL } from "../support/environment";
import { createPage, expect, test } from "../support/fixtures";

function ringWidth(target: Locator) {
	return target.evaluate(async (element) => {
		await Promise.all(element.getAnimations().map((animation) => animation.finished));
		const widths = [
			...getComputedStyle(element).boxShadow.matchAll(/0px 0px 0px ([\d.]+)px/g),
		].map((match) => Number(match[1]));
		return Math.max(0, ...widths);
	});
}

function cellOf(control: Locator) {
	return control.locator("xpath=ancestor::td[1]");
}

test("draws one focus ring per table cell and none around a checkbox cell or a row title", async ({
	owner,
}, testInfo) => {
	const page = await owner.context.newPage();

	await page.goto(`/page/${await createPage(owner, "Focus rings")}`);
	await page.getByRole("button", { name: "Add block" }).click();
	await page.getByRole("option", { name: /^Table view/ }).click();
	for (const type of ["Checkbox", "Date", "Person"]) {
		await page.getByRole("button", { name: "Add property" }).click();
		await page.getByRole("textbox", { name: "Property name" }).fill(`My ${type}`);
		await page.getByRole("button", { name: new RegExp(`^${type}`) }).click();
		await expect(page.getByRole("columnheader", { name: `My ${type}` })).toBeVisible();
		await page.keyboard.press("Escape");
	}
	await page.getByRole("button", { name: "New row" }).click();

	const cells = page.getByRole("table").getByRole("cell");
	const checkbox = cells.getByRole("checkbox", { name: "My Checkbox" });
	const checkboxCell = cellOf(checkbox);
	await checkbox.click();
	await expect(checkbox).toBeChecked();
	await expect(checkbox).toBeEnabled();
	await checkbox.focus();
	expect(await ringWidth(checkboxCell)).toBe(0);
	await page.keyboard.press("Tab");
	await page.keyboard.press("Shift+Tab");
	await expect(checkbox).toBeFocused();
	expect(await ringWidth(checkbox)).toBe(2);
	expect(await ringWidth(checkboxCell)).toBe(0);

	for (const name of ["My Date", "My Person"]) {
		const trigger = cells.getByRole("button", { name, exact: true });
		const cell = cellOf(trigger);
		await trigger.click();
		await expect(trigger).toHaveAttribute("data-state", "open");
		expect(await ringWidth(cell)).toBe(2);
		expect(await ringWidth(trigger)).toBe(0);
		await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
		await page.keyboard.press("Escape");
		await expect(trigger).toHaveAttribute("data-state", "closed");
	}

	const name = cells.getByRole("textbox", { name: "Name" });
	await name.focus();
	expect(await ringWidth(cellOf(name))).toBe(2);
	expect(await ringWidth(name)).toBe(0);

	await page.getByRole("row").last().hover();
	await cells.getByRole("button", { name: "Open", exact: true }).click();
	const title = page.getByRole("dialog").getByRole("textbox", { name: "Name" });
	await title.focus();
	expect(await ringWidth(title)).toBe(0);
	await page.screenshot({ path: testInfo.outputPath("title.png") });
	await page.close();
});

test("keeps the Vietnamese month name clear of the Today button", async ({ owner }, testInfo) => {
	await owner.context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: APP_URL }]);
	const page = await owner.context.newPage();

	try {
		await page.goto(`/page/${await createPage(owner, "Vietnamese calendar")}`);
		await page.getByRole("button", { name: "Thêm block" }).click();
		await page.getByRole("option", { name: /^View bảng/ }).click();
		await page.getByRole("button", { name: "Thêm property" }).click();
		await page.getByRole("textbox", { name: "Tên property" }).fill("Hạn");
		await page.getByRole("button", { name: /^Ngày/ }).click();
		await expect(page.getByRole("columnheader", { name: "Hạn" })).toBeVisible();
		await page.keyboard.press("Escape");
		await page.getByRole("button", { name: "Hàng mới" }).click();
		await page.getByRole("cell").getByRole("button", { name: "Hạn", exact: true }).click();

		const caption = page.getByText(/^Tháng \d{1,2}, \d{4}$/);
		await expect(caption).toBeVisible();
		const captionRight = await caption.evaluate((element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getBoundingClientRect().right;
		});
		const today = await page.getByRole("button", { name: "Hôm nay", exact: true }).boundingBox();
		expect(captionRight).toBeLessThanOrEqual(today!.x);
		await page.screenshot({ path: testInfo.outputPath("calendar-vi.png") });
	} finally {
		await page.close();
		await owner.context.clearCookies({ name: "NEXT_LOCALE" });
	}
});
