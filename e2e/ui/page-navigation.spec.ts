import type { Page } from "@playwright/test";

import { API_URL } from "../support/environment";
import { type Account, createPage, expect, readData, test } from "../support/fixtures";

const HELD_NAVIGATION_MS = 4_000;
const FELT_AS_INSTANT_MS = 2_000;
const QUIET_MS = 1_000;
const MAX_REQUESTS_FOR_TEXT_PAGE = 9;

async function addText(account: Account, pageId: string, text: string) {
	await readData(
		await account.api.post("pageBlock", {
			data: { page_id: pageId, type: "TEXT", content: { text }, style_config: {}, data_config: {} },
		}),
	);
}

async function addTable(account: Account, pageId: string, name: string) {
	const { id: databaseId } = await readData<{ id: string }>(
		await account.api.post(`pages/${pageId}/databases`, { data: { name } }),
	);
	const { id: viewId } = await readData<{ id: string }>(
		await account.api.post(`databases/${databaseId}/views`, { data: { name, type: "TABLE" } }),
	);
	const { id: blockId } = await readData<{ id: string }>(
		await account.api.post("pageBlock", {
			data: { page_id: pageId, type: "DATABASE_VIEW", content: {}, style_config: {}, data_config: {} },
		}),
	);
	await readData(
		await account.api.post(`pageBlock/${blockId}/database-views`, {
			data: { database_id: databaseId, view_id: viewId },
		}),
	);
	return databaseId;
}

async function addRow(account: Account, databaseId: string) {
	await readData(
		await account.api.post(`databases/${databaseId}/rows`, { data: { parentRowId: null } }),
	);
}

function sidebarPage(page: Page, title: string) {
	return page.getByRole("button", { name: title, exact: true }).first();
}

function recordApiRequests(page: Page) {
	const requests: string[] = [];
	page.on("request", (request) => {
		if (request.url().startsWith(`${API_URL}/`)) {
			requests.push(`${request.method()} ${request.url().slice(API_URL.length)}`);
		}
	});
	return requests;
}

async function openDashboard(account: Account) {
	const page = await account.context.newPage();
	await page.goto("/dashboard");
	await expect(page.getByRole("heading", { name: "Recently visited" })).toBeVisible();
	await page.waitForLoadState("networkidle");
	return page;
}

async function waitUntilQuiet(page: Page, requests: string[]) {
	for (let seen = -1; seen !== requests.length; ) {
		seen = requests.length;
		await page.waitForTimeout(QUIET_MS);
	}
}

function repeated(requests: string[]) {
	return requests.filter(
		(request, index) => request.startsWith("GET ") && requests.indexOf(request) !== index,
	);
}

async function holdNavigations(page: Page) {
	await page.route(
		(url) => url.searchParams.has("_rsc"),
		async (route) => {
			await new Promise((resolve) => setTimeout(resolve, HELD_NAVIGATION_MS));
			await route.continue().catch(() => undefined);
		},
	);
}

test("opens a page without loading the same data twice", async ({ owner }) => {
	test.setTimeout(120_000);
	const suffix = Date.now();
	const textPage = await createPage(owner, `Plain ${suffix}`);
	await addText(owner, textPage, "Plain content");
	const tablePage = await createPage(owner, `Tables ${suffix}`);
	const databaseIds = [
		await addTable(owner, tablePage, "First table"),
		await addTable(owner, tablePage, "Second table"),
	];
	for (const databaseId of databaseIds) await addRow(owner, databaseId);

	const page = await openDashboard(owner);
	const requests = recordApiRequests(page);

	await sidebarPage(page, `Plain ${suffix}`).click();
	await expect(page.getByText("Plain content")).toBeVisible();
	await waitUntilQuiet(page, requests);
	expect(repeated(requests)).toEqual([]);
	expect(requests.length).toBeLessThanOrEqual(MAX_REQUESTS_FOR_TEXT_PAGE);

	requests.length = 0;
	await sidebarPage(page, `Tables ${suffix}`).click();
	await expect(page.getByRole("table")).toHaveCount(2);
	await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveCount(2);
	await waitUntilQuiet(page, requests);
	expect(repeated(requests)).toEqual([]);
	for (const databaseId of databaseIds) {
		for (const path of ["", "/views", "/rows"]) {
			expect(requests).toContain(`GET /databases/${databaseId}${path}`);
		}
	}
	await page.close();
});

test("shows what others changed while another page was open", async ({ owner }) => {
	test.setTimeout(120_000);
	const suffix = Date.now();
	const firstPage = await createPage(owner, `First ${suffix}`);
	await addText(owner, firstPage, "Original content");
	const databaseId = await addTable(owner, firstPage, "Tasks");
	await createPage(owner, `Second ${suffix}`);

	const page = await openDashboard(owner);
	const requests = recordApiRequests(page);
	const title = page.getByRole("textbox", { name: "Page title" });
	const rows = page.getByRole("textbox", { name: "Name", exact: true });
	await sidebarPage(page, `First ${suffix}`).click();
	await expect(page.getByText("Original content")).toBeVisible();
	await expect(page.getByRole("table")).toBeVisible();
	await expect(rows).toHaveCount(0);
	await waitUntilQuiet(page, requests);

	await sidebarPage(page, `Second ${suffix}`).click();
	await expect(title).toHaveValue(`Second ${suffix}`);
	await waitUntilQuiet(page, requests);
	await addText(owner, firstPage, "Added by someone else");
	await addRow(owner, databaseId);
	await readData(
		await owner.api.post(`page/${firstPage}/comments`, { data: { body: "Comment from someone else" } }),
	);

	await sidebarPage(page, `First ${suffix}`).click();
	await expect(title).toHaveValue(`First ${suffix}`);
	await expect(page.getByText("Added by someone else")).toBeVisible();
	await expect(rows).toHaveCount(1);
	await expect(
		page.getByRole("region", { name: "Page comments" }).getByText("Comment from someone else"),
	).toBeVisible();
	await page.close();
});

test("applies access changes made while another page was open", async ({ owner, viewer }) => {
	test.setTimeout(120_000);
	const suffix = Date.now();
	const shareWithViewer = async (title: string) => {
		const pageId = await createPage(owner, title);
		const { id } = await readData<{ id: string }>(
			await owner.api.post(`page-shares/page/${pageId}`, {
				data: { user_id: viewer.id, access_level: "EDITOR" },
			}),
		);
		return id;
	};
	const loweredShare = await shareWithViewer(`Lowered ${suffix}`);
	const removedShare = await shareWithViewer(`Removed ${suffix}`);

	const page = await openDashboard(viewer);
	const requests = recordApiRequests(page);
	const title = page.getByRole("textbox", { name: "Page title" });
	await sidebarPage(page, `Lowered ${suffix}`).click();
	await expect(title).toHaveValue(`Lowered ${suffix}`);
	await waitUntilQuiet(page, requests);
	await sidebarPage(page, `Removed ${suffix}`).click();
	await expect(title).toHaveValue(`Removed ${suffix}`);
	await waitUntilQuiet(page, requests);

	await readData(
		await owner.api.patch(`page-shares/${loweredShare}`, { data: { access_level: "VIEWER" } }),
	);
	await sidebarPage(page, `Lowered ${suffix}`).click();
	await expect(page.getByRole("heading", { name: `Lowered ${suffix}`, level: 1 })).toBeVisible();
	await expect(title).toHaveCount(0);
	await waitUntilQuiet(page, requests);

	expect((await owner.api.delete(`page-shares/${removedShare}`)).ok()).toBe(true);
	await page.goBack();
	await expect(
		page.getByRole("heading", { name: "You don't have access to this page" }),
	).toBeVisible();
	await page.close();
});

test("opens a hovered page at once and loads nothing before the click", async ({ owner }) => {
	test.setTimeout(120_000);
	const suffix = Date.now();
	const pageId = await createPage(owner, `Hovered ${suffix}`);
	await createPage(owner, `Latest ${suffix}`);
	const page = await openDashboard(owner);
	const requests = recordApiRequests(page);

	const prefetched = page.waitForResponse(
		(response) =>
			response.url().includes(`/page/${pageId}?_rsc=`) &&
			!response.request().headers()["next-router-prefetch"],
	);
	await sidebarPage(page, `Hovered ${suffix}`).hover();
	await prefetched;
	await waitUntilQuiet(page, requests);
	expect(requests).toEqual([]);
	const visits = await readData<{ id: string }[]>(
		await owner.api.get(`page/visits/recent?workspaceId=${owner.workspaceId}`),
	);
	expect(JSON.stringify(visits)).not.toContain(pageId);

	await holdNavigations(page);
	await sidebarPage(page, `Hovered ${suffix}`).click();
	await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue(
		`Hovered ${suffix}`,
		{ timeout: FELT_AS_INSTANT_MS },
	);
	await page.close();
});

test("shows a loading screen while the server is still answering", async ({ owner }) => {
	test.setTimeout(120_000);
	const suffix = Date.now();
	const pageId = await createPage(owner, `Linked ${suffix}`);
	const page = await owner.context.newPage();
	const requests = recordApiRequests(page);
	const prefetched = page.waitForResponse((response) => {
		const headers = response.request().headers();
		return (
			/\/page\/[^/?]+\?_rsc=/.test(response.url()) &&
			headers["next-router-prefetch"] === "1" &&
			!headers["next-router-segment-prefetch"]
		);
	});
	const link = page.locator(`a[href="/page/${pageId}"]`).first();
	await page.goto("/dashboard");
	await link.scrollIntoViewIfNeeded();
	await prefetched;
	await waitUntilQuiet(page, requests);
	await holdNavigations(page);

	await link.click();

	await expect(page.getByRole("status", { name: "Loading page" })).toBeVisible({
		timeout: FELT_AS_INSTANT_MS,
	});
	await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue(`Linked ${suffix}`);
	await page.close();
});
