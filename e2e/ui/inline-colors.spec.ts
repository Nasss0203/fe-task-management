import type { Locator, Page } from "@playwright/test";
import { runBackendScript } from "../support/environment";
import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

type Block = { id: string; type: string; content: { text?: string } | null };

const GREEN_TEXT = "rgb(55, 114, 82)";
const YELLOW_BACKGROUND = "rgb(254, 231, 198)";

async function addBlock(
	owner: Account,
	pageId: string,
	type: string,
	text?: string,
	style_config: Record<string, unknown> = {},
) {
	return readData<Block>(
		await owner.api.post("pageBlock", {
			data: {
				page_id: pageId,
				parent_block_id: null,
				type,
				content: text === undefined ? null : { text },
				style_config,
				data_config: {},
				is_open: true,
			},
		}),
	);
}

async function listTexts(owner: Account, pageId: string) {
	const blocks = await readData<Block[]>(
		await owner.api.get(`pageBlock/page/${pageId}`),
	);
	return blocks.map((block) => block.content?.text ?? block.type);
}

function rowOf(page: Page, block: Block) {
	return page.locator(`[data-block-row]#block-${block.id}`);
}

async function selectText(row: Locator, start: number, length: number) {
	const field = row.locator("textarea, input").first();
	await field.focus();
	await field.press("Home");
	for (let step = 0; step < start; step += 1) await field.press("ArrowRight");
	for (let step = 0; step < length; step += 1) {
		await field.press("Shift+ArrowRight");
	}
	return field;
}

async function leaveAndSave(page: Page, field: Locator) {
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" &&
			response.url().includes("/pageBlock/"),
	);
	await field.blur();
	expect((await saved).ok()).toBe(true);
}

async function pickColor(
	page: Page,
	row: Locator,
	start: number,
	length: number,
	group: string,
	color: string,
) {
	const field = await selectText(row, start, length);
	await page.getByRole("button", { name: "Color", exact: true }).click();
	await page
		.getByRole("group", { name: group })
		.getByRole("button", { name: color })
		.click();
	await expect(field).toBeFocused();
	await leaveAndSave(page, field);
}

const colorOf = (locator: Locator, property: string) =>
	locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	);

async function expectEndpointColors(page: Page) {
	const get = page.locator("span", { hasText: /^GET$/ }).last();
	await expect(get).toBeVisible();
	expect(await colorOf(get, "color")).toBe(GREEN_TEXT);
	const whole = page.locator("span", { hasText: /^DELETE \/users\/\[id\]$/ }).last();
	expect(await colorOf(whole, "background-color")).toBe(YELLOW_BACKGROUND);
	const shownText = page.locator(":not(textarea)");
	for (const syntax of ["](color:green)", "](color:blue)", "](bg:"]) {
		await expect(page.getByText(syntax).and(shownText)).toHaveCount(0);
	}
}

test("colors endpoints by selecting text and keeps them everywhere the page is shown", async ({
	owner,
	browser,
	baseURL,
}) => {
	test.setTimeout(150_000);
	const pageId = await createPage(owner, "API endpoints");
	await addBlock(owner, pageId, "TABLE_OF_CONTENTS");
	const heading = await addBlock(owner, pageId, "HEADER", "Users API", { level: 2 });
	const list = await addBlock(owner, pageId, "TEXT", "GET /users");
	const create = await addBlock(owner, pageId, "BULLETED_LIST", "POST /users");
	const remove = await addBlock(owner, pageId, "TEXT", "DELETE /users/[id]");
	await addBlock(owner, pageId, "TEXT", "[PATCH](color:violet) /users");

	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	await pickColor(page, rowOf(page, list), 0, 3, "Text color", "Red");
	expect(await listTexts(owner, pageId)).toContain("[GET](color:red) /users");
	await pickColor(page, rowOf(page, list), 0, 3, "Text color", "Green");
	expect(await listTexts(owner, pageId)).toContain("[GET](color:green) /users");
	await pickColor(page, rowOf(page, remove), 0, 18, "Background color", "Yellow");
	await pickColor(page, rowOf(page, heading), 0, 5, "Text color", "Blue");

	const field = await selectText(rowOf(page, create), 0, 4);
	const colors = page.getByRole("group", { name: "Text color" });
	const toolbar = page.getByRole("toolbar", { name: "Text formatting" });
	await field.press("Control+Shift+H");
	await expect(colors).toBeVisible();
	await field.press("Escape");
	await expect(colors).toHaveCount(0);
	await expect(toolbar).toBeVisible();
	await field.press("Control+Shift+H");
	for (let step = 0; step < 4; step += 1) await field.press("ArrowDown");
	await expect(page.getByRole("status").filter({ hasText: "Text color" })).toHaveText("Text color: Yellow");
	await field.press("Enter");
	await expect(field).toHaveValue("POST /users");
	await expect(field).toBeFocused();
	await leaveAndSave(page, field);

	const texts = [
		"TABLE_OF_CONTENTS",
		"[Users](color:blue) API",
		"[GET](color:green) /users",
		"[POST](color:yellow) /users",
		"[DELETE /users/[id]](bg:yellow)",
		"[PATCH](color:violet) /users",
	];
	await page.reload();
	await expectEndpointColors(page);
	expect(await listTexts(owner, pageId)).toEqual(texts);
	await expect(page.getByText("[PATCH](color:violet) /users").first()).toBeVisible();
	await expect(page.getByRole("link", { name: "Users API" })).toBeVisible();

	const template = await readData<{ template: { id: string }; version: { id: string } }>(
		await owner.api.post(`templates/from-page/${pageId}`, { data: { name: "Endpoints" } }),
	);
	const versionPath = `templates/${template.template.id}/versions/${template.version.id}`;
	await readData(await owner.api.post(`${versionPath}/publish`));
	await readData(
		await owner.api.post(`templates/${template.template.id}/marketplace/publish`, {
			data: { version_id: template.version.id, offer_type: "FREE" },
		}),
	);
	await page.goto(`/creator/templates/${template.template.id}`);
	await expectEndpointColors(page);
	await page.goto(`/${versionPath}/preview`);
	await expectEndpointColors(page);

	await readData(
		await owner.api.post(`${versionPath}/use`, { data: { workspace_id: owner.workspaceId } }),
	);
	const pages = await readData<{ id: string; title: string }[]>(
		await owner.api.get(`page/workspace/${owner.workspaceId}`),
	);
	const used = pages.find((item) => item.id !== pageId && /endpoints/i.test(item.title));
	expect(used).toBeTruthy();
	expect(await listTexts(owner, used!.id)).toEqual(texts);

	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { subdomain } = await readData<{ subdomain: string }>(
		await owner.api.post(`page/${pageId}/publication`, { data: { include_descendants: false } }),
	);
	const guest = await browser.newContext({ baseURL, locale: "en-US" });
	const site = await guest.newPage();
	await site.goto(`/public/${subdomain}`);
	await expectEndpointColors(site);
	await guest.close();

	await page.goto(`/page/${pageId}`);
	await pickColor(page, rowOf(page, list), 0, 3, "Text color", "Default");
	expect(await listTexts(owner, pageId)).toContain("GET /users");
	await page.close();
});

test("colors selected text with a typed hex color, by mouse and by keyboard", async ({ owner }) => {
	const pageId = await createPage(owner, "Hex endpoints");
	const get = await addBlock(owner, pageId, "TEXT", "GET /users");
	const post = await addBlock(owner, pageId, "TEXT", "POST /users");
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const group = page.getByRole("group", { name: "Text color" });
	const input = group.getByRole("textbox", { name: "Custom color" });
	const selected = (field: Locator) =>
		field.evaluate((element: HTMLTextAreaElement) =>
			element.value.slice(element.selectionStart, element.selectionEnd),
		);

	const field = await selectText(rowOf(page, get), 0, 3);
	await page.getByRole("button", { name: "Color", exact: true }).click();
	await input.click();
	await input.fill("#1A7F5A");
	await group.getByRole("button", { name: "Apply" }).click();
	await expect(field).toBeFocused();
	await expect(field).toHaveValue("GET /users");
	expect(await selected(field)).toBe("GET");
	await leaveAndSave(page, field);

	const second = await selectText(rowOf(page, post), 0, 4);
	await second.press("Control+Shift+H");
	await second.press("Tab");
	await expect(input).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(group).toHaveCount(0);
	await expect(second).toBeFocused();
	expect(await selected(second)).toBe("POST");
	await second.press("Control+Shift+H");
	await second.press("Tab");
	await page.keyboard.type("#b4540a");
	await page.keyboard.press("Enter");
	await expect(second).toBeFocused();
	await leaveAndSave(page, second);

	expect(await listTexts(owner, pageId)).toEqual([
		"[GET](color:#1a7f5a) /users",
		"[POST](color:#b4540a) /users",
	]);
	await page.reload();
	const shown = page.locator("span", { hasText: /^GET$/ }).last();
	await expect(shown).toHaveCSS("color", "rgb(26, 127, 90)");
	await page.close();
});
