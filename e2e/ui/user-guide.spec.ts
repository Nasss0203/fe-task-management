import type { Page } from "@playwright/test";
import {
	createPage,
	expect,
	readData,
	registerAccount,
	test,
} from "../support/fixtures";

const sidebar = (page: Page) => page.locator('[data-sidebar="sidebar"]');

async function startTour(page: Page, topic: string) {
	await sidebar(page).getByRole("link", { name: "Guide", exact: true }).click();
	await page.getByRole("link", { name: topic }).click();
	await expect(page.getByRole("heading", { name: topic })).toBeVisible();
	await page.getByRole("button", { name: "Show me" }).click();
}

const openPage = (page: Page, title: string) =>
	sidebar(page).getByText(title, { exact: true }).first().click();

const tourStep = (page: Page, title: string) =>
	page.locator(".driver-popover").filter({
		has: page.locator(".driver-popover-title", { hasText: title }),
	});

const highlighted = (page: Page) => page.locator(".driver-active-element");

test("guides the user through sharing a page", async ({ owner }) => {
	const title = `Guide share ${Date.now()}`;
	await createPage(owner, title);
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await startTour(page, "Share a page");
	await expect(page).toHaveURL(/\/dashboard\/guide\/sharePage$/);
	await expect(page.getByText("The tour starts there.")).toBeVisible();
	await openPage(page, title);

	await expect(tourStep(page, "Share the page")).toBeVisible();
	await expect(highlighted(page)).toHaveAttribute("data-tour", "page-share");
	const next = page.locator(".driver-popover-next-btn");
	await expect(next).toHaveAttribute("aria-disabled", "true");

	await highlighted(page).click();
	await expect(tourStep(page, "General access")).toBeVisible();
	await expect(highlighted(page)).toHaveAttribute(
		"data-tour",
		"page-share-access",
	);

	await next.click();
	await expect(tourStep(page, "Copy link")).toBeVisible();
	await page.waitForTimeout(1_000);
	await expect(tourStep(page, "Copy link")).toBeVisible();
	await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();

	await page.locator(".driver-popover-prev-btn").click();
	await expect(tourStep(page, "General access")).toBeVisible();
	await next.click();
	await expect(tourStep(page, "Copy link")).toBeVisible();
	await next.click();
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await expect(page.locator("body")).not.toHaveClass(/driver-active/);

	await startTour(page, "Share a page");
	await openPage(page, title);
	await expect(tourStep(page, "Share the page")).toBeVisible();
	await highlighted(page).click();
	await expect(tourStep(page, "General access")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
	await page.close();
});

test("guides the user to the invite form and keeps it usable", async ({
	owner,
}) => {
	const invitee = await registerAccount("guide-invitee");
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await startTour(page, "Invite members to the workspace");

	await expect(tourStep(page, "Workspace menu")).toBeVisible();
	await highlighted(page).click();
	await expect(tourStep(page, "Invite members")).toBeVisible();
	await page.getByRole("menuitem", { name: "Invite members" }).click();
	await expect(tourStep(page, "Pick people and a role")).toBeVisible();

	const form = page.getByRole("dialog", { name: "Add members" });
	await form.getByRole("textbox").fill(invitee.email);
	await form.getByRole("button", { name: new RegExp(invitee.username) }).click();
	await form.getByRole("combobox").click();
	await page.getByRole("option", { name: /Workspace owner/ }).click();
	await expect(form.getByRole("combobox")).toContainText("Workspace owner");

	await page.locator(".driver-popover-next-btn").click();
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await expect(form).toBeVisible();
	await page.close();
});

test("guides the user through creating a teamspace", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await startTour(page, "Create a teamspace and invite members");

	await expect(tourStep(page, "Create a teamspace")).toBeVisible();
	await highlighted(page).hover();
	await highlighted(page).locator("button:not([aria-haspopup])").click();
	await expect(tourStep(page, "Name your teamspace")).toBeVisible();

	const name = `Guide team ${Date.now()}`;
	const form = page.getByRole("dialog", { name: "Create teamspace" });
	await form.getByPlaceholder("New teamspace").fill(name);
	await form.getByRole("button", { name: "Create teamspace" }).click();

	await expect(tourStep(page, "Teamspace options")).toBeVisible();
	await highlighted(page).hover();
	await highlighted(page).locator("[aria-haspopup=menu]").click();
	await expect(tourStep(page, "Members")).toBeVisible();
	await page.getByRole("menuitem", { name: "Members" }).click();
	await expect(tourStep(page, "Invite to the teamspace")).toBeVisible();
	await expect(page.getByRole("dialog", { name })).toBeVisible();

	await page.keyboard.press("Escape");
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await expect(page.getByRole("dialog", { name })).toHaveCount(0);

	await startTour(page, "Create a teamspace and invite members");
	await expect(tourStep(page, "Create a teamspace")).toBeVisible();
	await page.locator(".driver-popover-next-btn").click();
	await expect(tourStep(page, "Teamspace options")).toBeVisible();
	await page.locator(".driver-popover-close-btn").click();
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await page.close();
});

test("explains database views on the opened page, or drops the tour", async ({
	owner,
}) => {
	const plainTitle = `Guide plain ${Date.now()}`;
	const databaseTitle = `Guide database ${Date.now()}`;
	await createPage(owner, plainTitle);
	const databasePageId = await createPage(owner, databaseTitle);
	await readData(
		await owner.api.put(`page/${databasePageId}/preset`, {
			data: { preset: "tasks" },
		}),
	);

	const page = await owner.context.newPage();
	await page.goto("/dashboard");
	await startTour(page, "Switch views, filter and sort");
	await openPage(page, plainTitle);
	await expect(
		page.getByText("This page has no database you can edit."),
	).toBeVisible();
	await openPage(page, databaseTitle);
	await expect(page.locator('[data-tour="database-filter"]')).toBeVisible();
	await page.waitForTimeout(1_000);
	await expect(page.locator(".driver-popover")).toHaveCount(0);

	await startTour(page, "Switch views, filter and sort");
	await openPage(page, databaseTitle);
	for (const title of ["Views", "Add a view", "Filter", "Sort"]) {
		await expect(tourStep(page, title)).toBeVisible();
		await page.locator(".driver-popover-next-btn").click();
	}
	await expect(page.locator(".driver-popover")).toHaveCount(0);
	await page.close();
});

test("opens the sidebar for a tour on a phone", async ({ owner }) => {
	const title = `Guide phone ${Date.now()}`;
	await createPage(owner, title);
	const page = await owner.context.newPage();
	await page.setViewportSize({ width: 375, height: 812 });

	await page.goto("/dashboard/guide/inviteWorkspace");
	await page.getByRole("button", { name: "Show me" }).click();
	await expect(tourStep(page, "Workspace menu")).toBeVisible();
	await highlighted(page).click();
	await expect(tourStep(page, "Invite members")).toBeVisible();
	await page.locator(".driver-popover-prev-btn").click();
	await expect(tourStep(page, "Workspace menu")).toBeVisible();
	await page.locator(".driver-popover-close-btn").click();
	await expect(page.locator(".driver-popover")).toHaveCount(0);

	await page.goto("/dashboard/guide/sharePage");
	await page.getByRole("button", { name: "Show me" }).click();
	await expect(sidebar(page)).toBeVisible();
	await page.getByText("Cancel", { exact: true }).click({ timeout: 5_000 });
	await expect(page.getByText("The tour starts there.")).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect(sidebar(page)).toHaveCount(0);

	await page.getByRole("button", { name: "Show me" }).click();
	await openPage(page, title);
	await expect(tourStep(page, "Share the page")).toBeVisible();
	await expect(sidebar(page)).toHaveCount(0);
	await highlighted(page).click();
	await expect(tourStep(page, "General access")).toBeVisible();
	await page.close();
});

test("shows not found for an unknown topic", async ({ owner }) => {
	const page = await owner.context.newPage();
	await page.goto("/dashboard/guide/unknown");
	await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
	await page.goto("/dashboard/guide/favorites");
	await expect(page).toHaveTitle("Add a page to Favorites — Taskmanly");
	await expect(
		page.getByRole("heading", { name: "Add a page to Favorites" }),
	).toBeVisible();
	await page.close();
});
