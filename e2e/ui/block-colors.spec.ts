import type { Locator, Page } from "@playwright/test";
import { runBackendScript } from "../support/environment";
import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

type Block = {
	id: string;
	type: string;
	parent_block_id: string | null;
	content: { text?: string } | null;
	style_config: Record<string, unknown> | null;
};

const GREEN_TEXT = "rgb(55, 114, 82)";
const GREEN_BACKGROUND = "rgb(211, 238, 221)";
const BLUE_BACKGROUND = "rgb(209, 235, 252)";
const PURPLE_TEXT = "rgb(123, 83, 152)";

async function addBlock(
	owner: Account,
	pageId: string,
	type: string,
	content: Record<string, unknown> | null,
	style_config: Record<string, unknown> = {},
	parentBlockId: string | null = null,
) {
	return readData<Block>(
		await owner.api.post("pageBlock", {
			data: {
				page_id: pageId,
				parent_block_id: parentBlockId,
				type,
				content,
				style_config,
				data_config: {},
				is_open: true,
			},
		}),
	);
}

async function listBlocks(owner: Account, pageId: string) {
	return readData<Block[]>(await owner.api.get(`pageBlock/page/${pageId}`));
}

async function addDatabase(owner: Account, pageId: string, parentBlockId: string) {
	const database = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, {
			data: { name: "Content calendar" },
		}),
	);
	const view = await readData<{ id: string }>(
		await owner.api.post(`databases/${database.id}/views`, {
			data: { name: "Table", type: "TABLE" },
		}),
	);
	const block = await addBlock(owner, pageId, "DATABASE_VIEW", {}, {}, parentBlockId);
	await readData(
		await owner.api.post(`pageBlock/${block.id}/database-views`, {
			data: { database_id: database.id, view_id: view.id },
		}),
	);
	await readData(
		await owner.api.post(`databases/${database.id}/rows`, {
			data: { parentRowId: null },
		}),
	);
}

async function buildPlannerPage(owner: Account) {
	const pageId = await createPage(owner, "Social Media Planner");
	const heading = await addBlock(owner, pageId, "HEADER", { text: "Platforms" }, { level: 2 });
	const left = await addBlock(owner, pageId, "TEXT", { text: "Menu" });
	const right = await addBlock(owner, pageId, "TEXT", { text: "This week" });
	await readData(
		await owner.api.post("pageBlock/columns", {
			data: { page_id: pageId, block_ids: [left.id, right.id] },
		}),
	);
	const [menuColumn, mainColumn] = (await listBlocks(owner, pageId)).filter(
		(block) => block.type === "COLUMN",
	);
	const menu = await addBlock(owner, pageId, "SECTION", {}, { background_color: "blue" }, menuColumn.id);
	await addBlock(owner, pageId, "TEXT", { text: "All posts" }, {}, menu.id);
	const main = await addBlock(owner, pageId, "SECTION", {}, {}, mainColumn.id);
	await addBlock(owner, pageId, "TEXT", { text: "Posts for this week" }, {}, main.id);
	await addDatabase(owner, pageId, main.id);
	const toggle = await addBlock(owner, pageId, "TOGGLE", { text: "How to use" }, { text_color: "purple", background_color: "purple" });
	await addBlock(owner, pageId, "TEXT", { text: "Write the caption first" }, {}, toggle.id);
	await addBlock(owner, pageId, "DIVIDER", null, { text_color: "blue" });
	return { pageId, headingId: heading.id, regionId: main.id };
}

async function pickColor(page: Page, row: Locator, group: string, color: string) {
	await row.hover({ position: { x: 100, y: 12 } });
	await row.getByRole("button", { name: "Block actions" }).first().click();
	await page.getByRole("option", { name: "Color" }).click();
	const saved = page.waitForResponse(
		(response) =>
			response.request().method() === "PATCH" &&
			response.url().includes("/pageBlock/"),
	);
	await page
		.getByRole("group", { name: group })
		.getByRole("button", { name: color })
		.click();
	expect((await saved).ok()).toBe(true);
}

function colorOf(locator: Locator, property: "color" | "background-color") {
	return locator.evaluate((element, name) => {
		let node: Element | null = element;
		while (node) {
			const value = getComputedStyle(node).getPropertyValue(name);
			if (name === "color" || value !== "rgba(0, 0, 0, 0)") return value;
			node = node.parentElement;
		}
		return "";
	}, property);
}

async function expectPlannerColors(page: Page, heading: Locator, toggle: Locator) {
	await expect(page.getByText("Posts for this week")).toBeVisible();
	await expect.poll(() => colorOf(heading, "color")).toBe(GREEN_TEXT);
	expect(await colorOf(page.getByText("Posts for this week"), "background-color")).toBe(GREEN_BACKGROUND);
	expect(await colorOf(page.getByText("All posts"), "background-color")).toBe(BLUE_BACKGROUND);
	expect(await colorOf(toggle, "color")).toBe(PURPLE_TEXT);
	await expect(page.getByText("Untitled section")).toHaveCount(0);
}

test("colors a heading and a region, then keeps them on the site, in a template and in its copy", async ({
	owner,
	browser,
	baseURL,
}) => {
	test.setTimeout(150_000);
	const { pageId, headingId, regionId } = await buildPlannerPage(owner);
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	await pickColor(page, page.locator(`[data-block-row]#block-${headingId}`), "Text color", "Green");
	await pickColor(page, page.locator(`#block-${regionId}`), "Background color", "Green");
	await page.reload();
	await expect(page.locator(`#block-${regionId}`)).toBeVisible();

	const blocks = await listBlocks(owner, pageId);
	expect(blocks.find((block) => block.type === "HEADER")?.style_config).toEqual({ level: 2, text_color: "green" });
	expect(blocks.find((block) => block.id === regionId)?.style_config).toEqual({ background_color: "green" });
	expect(await colorOf(page.locator(`#block-${regionId} textarea`).first(), "background-color")).toBe(GREEN_BACKGROUND);

	const copy = await readData<Block>(await owner.api.post(`pageBlock/${regionId}/duplicate`));
	expect(copy.style_config).toEqual({ background_color: "green" });
	await owner.api.delete(`pageBlock/${copy.id}`);

	const template = await readData<{ template: { id: string }; version: { id: string } }>(
		await owner.api.post(`templates/from-page/${pageId}`, { data: { name: "Planner" } }),
	);
	const versionPath = `templates/${template.template.id}/versions/${template.version.id}`;
	await readData(await owner.api.post(`${versionPath}/publish`));
	await readData(
		await owner.api.post(`templates/${template.template.id}/marketplace/publish`, {
			data: { version_id: template.version.id, offer_type: "FREE" },
		}),
	);
	await page.goto(`/creator/templates/${template.template.id}`);
	await expectPlannerColors(
		page,
		page.getByRole("heading", { name: "Platforms" }),
		page.getByText("How to use"),
	);
	await page.goto(`/${versionPath}/preview`);
	await expectPlannerColors(
		page,
		page.getByRole("combobox", { name: "Heading 2" }),
		page.getByRole("textbox", { name: "Toggle" }),
	);

	await readData(
		await owner.api.post(`${versionPath}/use`, { data: { workspace_id: owner.workspaceId } }),
	);
	const pages = await readData<{ id: string; title: string }[]>(
		await owner.api.get(`page/workspace/${owner.workspaceId}`),
	);
	const used = pages.find((item) => item.id !== pageId && /Planner/.test(item.title));
	expect(used).toBeTruthy();
	const styles = (list: Block[]) => list.map((block) => `${block.type} ${JSON.stringify(block.style_config)}`).sort();
	expect(styles(await listBlocks(owner, used!.id))).toEqual(styles(await listBlocks(owner, pageId)));

	const setup = runBackendScript(["enable-public-sites", owner.email, owner.workspaceId]);
	expect(setup.status, setup.stderr).toBe(0);
	const { subdomain } = await readData<{ subdomain: string }>(
		await owner.api.post(`page/${pageId}/publication`, { data: { include_descendants: false } }),
	);
	const guest = await browser.newContext({ baseURL, locale: "en-US" });
	const site = await guest.newPage();
	await site.goto(`/public/${subdomain}`);
	await expectPlannerColors(
		site,
		site.getByRole("heading", { name: "Platforms" }),
		site.getByText("How to use"),
	);
	await guest.close();
	await page.close();
});

type Property = { id: string; type: string };

async function addColoredDatabase(owner: Account, pageId: string, background_color: string) {
	const { id: databaseId } = await readData<{ id: string }>(
		await owner.api.post(`pages/${pageId}/databases`, { data: { name: "Release Tasks" } }),
	);
	const post = async <T>(path: string, data: unknown) =>
		readData<T>(await owner.api.post(`databases/${databaseId}/${path}`, { data }));
	const status = await post<Property>("properties", { name: "Status", type: "STATUS" });
	const views: { id: string }[] = [];
	for (const type of ["TABLE", "BOARD", "CALENDAR", "LIST"]) {
		views.push(await post("views", { name: `${type} view`, type }));
	}
	for (const viewId of [views[0].id, views[1].id, views[3].id]) {
		await readData(
			await owner.api.patch(`databases/${databaseId}/views/${viewId}/group`, { data: { propertyId: status.id } }),
		);
	}
	const { properties } = await readData<{ properties: Property[] }>(await owner.api.get(`databases/${databaseId}`));
	const idOf = (type: string) => properties.find((property) => property.type === type)!.id;
	const today = new Date().toLocaleDateString("en-CA");
	for (const title of ["Fix login", "Write release notes"]) {
		const row = await post<{ id: string }>("rows", { parentRowId: null });
		for (const [propertyId, value] of [[idOf("TITLE"), title], [idOf("DATE"), { start: today }]] as const) {
			await readData(await owner.api.patch(`database-rows/${row.id}/values/${propertyId}`, { data: { value } }));
		}
	}
	const block = await addBlock(owner, pageId, "DATABASE_VIEW", {}, { background_color });
	await readData(
		await owner.api.post(`pageBlock/${block.id}/database-views`, { data: { database_id: databaseId, view_id: views[0].id } }),
	);
	return block.id;
}

function findGraySurfaces(block: Locator) {
	return block.evaluate((root) => {
		const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
		const toRgba = (color: string) => {
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = color;
			canvas.fillRect(0, 0, 1, 1);
			return [...canvas.getImageData(0, 0, 1, 1).data];
		};
		return [...root.querySelectorAll("*")].flatMap((element) => {
			const color = getComputedStyle(element).backgroundColor;
			const [red, green, blue, alpha] = toRgba(color);
			const isGray = Math.max(red, green, blue) - Math.min(red, green, blue) < 3;
			return alpha > 250 && isGray ? [`${element.tagName} ${element.getAttribute("class") ?? ""} ${color}`] : [];
		});
	});
}

test("tints every view of a colored database and gives it room, in light and dark mode", async ({ owner }) => {
	test.setTimeout(150_000);
	const pageId = await createPage(owner, "Release plan");
	const lineId = (await addBlock(owner, pageId, "TEXT", { text: "Colored line" }, { background_color: "green" })).id;
	const plainId = (await addBlock(owner, pageId, "TEXT", { text: "Plain line" })).id;
	const databaseId = await addColoredDatabase(owner, pageId, "green");
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);

	const block = page.locator(`#block-${databaseId}`);
	const frame = block.locator("[style*='--block-bg-green']");
	for (const [scheme, green] of [["light", GREEN_BACKGROUND], ["dark", "rgb(36, 61, 48)"]] as const) {
		await page.evaluate((theme) => {
			localStorage.setItem("theme", theme);
			window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: theme }));
		}, scheme);
		for (const view of ["TABLE", "BOARD", "CALENDAR", "LIST"]) {
			await block.getByRole("button", { name: `${view} view`, exact: true }).click();
			await expect(block.getByText("Fix login").or(block.locator("input[value='Fix login']")).first()).toBeVisible();
			await page.mouse.move(0, 0);
			await page.waitForTimeout(300);
			expect.soft(await findGraySurfaces(frame), `${scheme} ${view}`).toEqual([]);
			await expect.soft(frame).toHaveCSS("background-color", green);
		}
		await expect(frame).toHaveCSS("padding", "12px 16px");
	}
	await block.getByRole("button", { name: "CALENDAR view", exact: true }).click();
	await expect(block.locator(".db-calendar-event").first()).toHaveCSS("background-color", "rgb(36, 61, 48)");
	await expect(page.locator(`#block-${lineId} [style*='--block-bg-green']`)).toHaveCSS("padding", "4px 8px");
	await expect(page.locator(`#block-${plainId} [style*='--block-']`)).toHaveCount(0);

	await page.setViewportSize({ width: 390, height: 844 });
	await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
	await page.evaluate(() => localStorage.removeItem("theme"));
	await page.close();
});

test("paints a region with a typed hex color that stays readable in light and dark mode", async ({ owner }) => {
	const pageId = await createPage(owner, "Hex colors");
	const region = await addBlock(owner, pageId, "SECTION", {}, {});
	await addBlock(owner, pageId, "TEXT", { text: "Inside the region" }, {}, region.id);
	const bright = await addBlock(owner, pageId, "TEXT", { text: "Bright text" }, { text_color: "#ffff00" });
	const pale = await addBlock(owner, pageId, "TEXT", { text: "Pale region" }, { background_color: "#fef9c3" });
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const section = page.locator(`#block-${region.id} section`);
	await section.locator("[data-block-row]").first().hover();
	await section.getByRole("button", { name: "Change section color" }).click();
	const group = page.getByRole("group", { name: "Background color" });
	const input = group.getByRole("textbox", { name: "Custom color" });
	for (const invalid of ["red;", "#12", "#gggggg"]) {
		await input.fill(invalid);
		await expect(group.getByRole("button", { name: "Apply" })).toBeDisabled();
	}
	await input.fill("#1A7F5A");
	const saved = page.waitForResponse((response) => response.request().method() === "PATCH");
	await input.press("Enter");
	expect((await saved).ok()).toBe(true);
	const stored = (await listBlocks(owner, pageId)).find((block) => block.id === region.id);
	expect(stored?.style_config).toEqual({ background_color: "#1a7f5a" });

	for (const [scheme, brightText] of [["light", "rgb(122, 122, 0)"], ["dark", "rgb(255, 255, 0)"]] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		await page.reload();
		const inside = page.locator(`#block-${region.id} textarea`).first();
		await expect(inside).toBeVisible();
		await expect.poll(() => colorOf(inside, "background-color")).toBe("rgb(26, 127, 90)");
		expect(await colorOf(inside, "color")).toBe("rgb(255, 255, 255)");
		expect(await colorOf(page.locator(`#block-${bright.id} textarea`), "color")).toBe(brightText);
		const paleText = page.locator(`#block-${pale.id} textarea`);
		expect(await colorOf(paleText, "color")).toBe("rgb(0, 0, 0)");
		expect(await colorOf(paleText, "background-color")).toBe("rgb(254, 249, 195)");
	}
	await page.close();
});

test("rejects a color outside the palette for every kind of block", async ({ owner }) => {
	const pageId = await createPage(owner, "Palette");
	for (const type of ["TEXT", "SECTION", "CALLOUT", "EMBED"]) {
		const { id } = await addBlock(owner, pageId, type, {});
		const save = (style_config: Record<string, unknown>) =>
			owner.api.patch(`pageBlock/${id}`, { data: { style_config } });
		expect((await save({ text_color: "violet" })).status()).toBe(400);
		for (const invalid of ["red;", "#12", "#gggggg"]) {
			expect((await save({ background_color: invalid })).status()).toBe(400);
		}
		expect((await save({ background_color: "#ff0000" })).status()).toBe(200);
		expect((await save({ text_color: "purple" })).status()).toBe(200);
	}
});

test("keeps an untitled region tight, with its controls on hover", async ({ owner }) => {
	const pageId = await createPage(owner, "Region spacing");
	const region = await addBlock(owner, pageId, "SECTION", {}, { background_color: "green" });
	await addBlock(owner, pageId, "TEXT", { text: "First line" }, {}, region.id);
	const page = await owner.context.newPage();
	await page.goto(`/page/${pageId}`);
	const section = page.locator(`#block-${region.id} section`);
	const line = section.locator("[data-block-row]").first();
	const name = section.getByPlaceholder("Untitled section");
	const header = name.locator("..");
	const gap = async () => (await line.boundingBox())!.y - (await section.boundingBox())!.y;

	await expect(line).toBeVisible();
	await page.mouse.move(0, 0);
	await expect(header).toHaveCSS("opacity", "0");
	const restingGap = await gap();
	expect(restingGap).toBeLessThanOrEqual(12);

	await line.hover();
	await expect(header).toHaveCSS("opacity", "1");
	expect(await gap()).toBe(restingGap);

	await section.getByRole("button", { name: "Change section color" }).click();
	const recolored = page.waitForResponse((response) => response.request().method() === "PATCH");
	await page.getByRole("group", { name: "Background color" }).getByRole("button", { name: "Blue" }).click();
	expect((await recolored).ok()).toBe(true);
	await page.keyboard.press("Escape");

	await line.hover();
	await name.click();
	await page.keyboard.type("Morning");
	await expect(name).toBeFocused();
	expect(await gap()).toBeGreaterThan(restingGap + 20);
	const named = page.waitForResponse((response) => response.request().method() === "PATCH");
	await name.blur();
	expect((await named).ok()).toBe(true);
	await page.reload();
	await expect(page.getByPlaceholder("Untitled section")).toHaveValue("Morning");
	const saved = (await listBlocks(owner, pageId)).find((block) => block.id === region.id);
	expect(saved?.style_config).toEqual({ background_color: "blue" });
	await page.close();
});
