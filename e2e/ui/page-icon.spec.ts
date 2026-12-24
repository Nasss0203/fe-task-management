import { createPage, expect, readData, test } from "../support/fixtures";

test("changes the page icon from the full emoji set and keeps it", async ({ owner, baseURL }) => {
	test.setTimeout(120_000);
	const title = "Launch plan";
	const pageId = await createPage(owner, title);
	const page = await owner.context.newPage();
	const violations: string[] = [];
	const requests: string[] = [];
	page.on("console", (message) => {
		if (message.text().includes("Content Security Policy")) violations.push(message.text());
	});
	page.on("request", (request) => requests.push(request.url()));

	await owner.context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: baseURL! }]);
	await page.goto(`/page/${pageId}`);
	const icon = page.getByRole("button", { name: "Đổi icon trang" });
	await expect(icon).toHaveText("📄");
	await page.waitForLoadState("networkidle");

	const beforeOpening = requests.length;
	await icon.click();
	const picker = page.getByRole("dialog", { name: "Chọn icon" });
	const search = picker.getByRole("searchbox", { name: "Tìm emoji" });
	await expect(search).toBeFocused();
	await expect(picker.getByRole("gridcell").nth(20)).toBeVisible();
	expect(requests.slice(beforeOpening).filter((url) => url.includes("/_next/")).length).toBeGreaterThan(0);
	expect(requests.filter((url) => url.includes("jsdelivr"))).toEqual([]);
	const rows = Number(await picker.getByRole("grid").getAttribute("aria-rowcount"));
	expect(rows * 9).toBeGreaterThan(1500);

	const tabs = picker.getByRole("group", { name: "Chủ đề emoji" });
	for (const [name, sample] of [["Đồ vật", "Kính mắt"], ["Cờ", "Cờ ô vuông"], ["Động vật & thiên nhiên", "Mặt khỉ"]]) {
		await tabs.getByRole("button", { name, exact: true }).click();
		await expect(picker.getByRole("gridcell", { name: sample, exact: true })).toBeInViewport();
		await expect(tabs.getByRole("button", { name, exact: true })).toHaveAttribute("aria-current", "true");
		await expect(tabs.locator("[aria-current]")).toHaveCount(1);
	}
	await expect(search).toBeFocused();

	await search.fill("ten lua");
	const saved = page.waitForResponse((response) => response.request().method() === "PATCH" && response.url().includes(`/page/${pageId}`));
	await picker.getByRole("gridcell", { name: "Tên lửa", exact: true }).click();
	expect((await saved).ok()).toBe(true);
	await expect(picker).toHaveCount(0);
	await expect(icon).toHaveText("🚀");
	await expect(page.locator("[data-sidebar=sidebar]").first().getByText("🚀")).toBeVisible();

	await page.reload();
	await expect(icon).toHaveText("🚀");

	await icon.click();
	await picker.getByRole("button", { name: "Bỏ icon" }).click();
	await expect(icon).toHaveText("📄");
	await expect
		.poll(async () => (await readData<{ icon: string | null }>(await owner.api.get(`page/${pageId}`))).icon)
		.toBeNull();

	await icon.click();
	await expect(search).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(picker).toHaveCount(0);
	await expect(icon).toBeFocused();

	expect((await owner.api.patch(`page/${pageId}/lock`, { data: { locked: true } })).ok()).toBe(true);
	await page.reload();
	await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
	await expect(icon).toHaveCount(0);
	expect(violations).toEqual([]);

	await owner.context.clearCookies({ name: "NEXT_LOCALE" });
	await page.close();
});

test("scrolls and picks a workspace icon inside the settings dialog", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	const switcher = page.locator("[data-tour=workspace-menu]");
	await switcher.click();
	await page.getByRole("menuitem", { name: "Settings" }).click();
	const settings = page.getByRole("dialog", { name: "Settings" });
	await settings.getByRole("button", { name: "Workspace", exact: true }).click();
	const icon = settings.getByRole("button", { name: "Change workspace icon" });
	await icon.click();

	const picker = page.getByRole("dialog", { name: "Pick an icon" });
	const firstRow = picker.getByRole("gridcell", { name: "Grinning face", exact: true });
	await firstRow.hover();
	await page.mouse.wheel(0, 1_500);
	await expect(firstRow).toHaveCount(0);

	await picker.getByRole("searchbox", { name: "Search emoji" }).fill("bullseye");
	await picker.getByRole("gridcell", { name: "Bullseye", exact: true }).click();
	await expect(picker).toHaveCount(0);
	await expect(icon).toHaveText("🎯");
	await expect(settings).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(switcher).toContainText("🎯");
	await page.close();
});
