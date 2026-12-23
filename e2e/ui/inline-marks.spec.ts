import type { Locator, Page } from "@playwright/test";

import {
	type Account,
	createPage,
	expect,
	readData,
	test,
} from "../support/fixtures";

type Block = { id: string; content: { text?: string } | null };

const PUSH_DEADLINE_MS = 10_000;

async function addBlock(
	owner: Account,
	pageId: string,
	type: string,
	text: string,
	style_config: Record<string, unknown> = {},
) {
	return readData<Block>(
		await owner.api.post("pageBlock", {
			data: { page_id: pageId, type, content: { text }, style_config, data_config: {} },
		}),
	);
}

async function listTexts(owner: Account, pageId: string) {
	const blocks = await readData<Block[]>(await owner.api.get(`pageBlock/page/${pageId}`));
	return blocks.map((block) => block.content?.text);
}

const fieldOf = (page: Page, block: Block) =>
	page.locator(`[data-block-row]#block-${block.id}`).locator("textarea, input:not([type='checkbox'])").first();

async function open(owner: Account, pageId: string, viewport?: { width: number; height: number }) {
	const page = await owner.context.newPage();
	if (viewport) await page.setViewportSize(viewport);
	await page.goto(`/page/${pageId}`);
	return page;
}

async function select(field: Locator, start: number, end = start) {
	await field.focus();
	await field.evaluate(
		(element: HTMLTextAreaElement, [from, to]) => element.setSelectionRange(from, to),
		[start, end],
	);
}

const caretOf = (field: Locator) =>
	field.evaluate((element: HTMLTextAreaElement) => element.selectionStart);

function measureLayer(field: Locator) {
	return field.evaluate((element: HTMLTextAreaElement) => {
		const layer = element.parentElement!.querySelector<HTMLElement>(
			":scope > [aria-hidden='true']",
		)!;
		const characters: { x: number; y: number; width: number }[] = [];
		const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const node = walker.currentNode as Text;
			for (let index = 0; index < node.length; index += 1) {
				const range = document.createRange();
				range.setStart(node, index);
				range.setEnd(node, index + 1);
				const { x, y, width, height } = range.getBoundingClientRect();
				characters.push({ x, y: y + height / 2, width });
			}
		}
		const box = element.getBoundingClientRect();
		return {
			characters,
			right: box.right,
			scroll: [layer.scrollLeft, element.scrollLeft],
			height: [layer.scrollHeight, element.scrollHeight],
		};
	});
}

test("hides the syntax while editing and puts the caret on the letter that was clicked", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline marks");
	const heading = await addBlock(owner, pageId, "HEADER", "***~~[`Giới thiệu`](bg:gray)~~***", { level: 1 });
	const source =
		"Trang này **ghi lại các bước đăng ký**, *đăng nhập* và ~~xoá~~ `gỡ người dùng Meta` khỏi [hệ thống của **Taskmanly**](https://taskmanly.app/docs), [có màu nền](bg:yellow) và [chữ màu xanh lá](color:green) nằm giữa một câu đủ dài để xuống dòng nhiều lần.";
	const text = await addBlock(owner, pageId, "TEXT", source);
	const page = await open(owner, pageId, { width: 700, height: 900 });

	const title = fieldOf(page, heading);
	await page.locator("s", { hasText: "Giới thiệu" }).first().click();
	await expect(title).toBeFocused();
	await expect(title).toHaveValue("Giới thiệu");
	await expect(page.getByText(/\*\*|~~|\]\(bg:/)).toHaveCount(0);

	const field = fieldOf(page, text);
	await field.focus();
	const { characters, height } = await measureLayer(field);
	expect(height[0]).toBe(height[1]);
	expect(new Set(characters.map(({ y }) => Math.round(y))).size).toBeGreaterThan(2);
	for (let index = 1; index < characters.length - 1; index += 5) {
		const { x, y, width } = characters[index];
		if (width < 3) continue;
		await page.mouse.click(x + 1, y);
		expect(await caretOf(field), `character ${index}`).toBe(index);
	}

	await field.blur();
	await page.waitForTimeout(500);
	expect(await listTexts(owner, pageId)).toEqual(["***~~[`Giới thiệu`](bg:gray)~~***", source]);
	await page.close();
});

test("lights up the marks in use and changes only the one that is pressed", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline toolbar");
	const block = await addBlock(owner, pageId, "TEXT", "[Giới thiệu](bg:gray) ứng dụng");
	const page = await open(owner, pageId);
	const field = fieldOf(page, block);
	const button = (name: string) => page.getByRole("button", { name, exact: true });

	await select(field, 0, 10);
	for (const name of ["Bold", "Italic", "Strikethrough", "Code"]) {
		await expect(button(name)).toHaveAttribute("aria-pressed", "false");
		await button(name).click();
		await expect(button(name)).toHaveAttribute("aria-pressed", "true");
	}
	await expect(field).toHaveValue("Giới thiệu ứng dụng");
	await button("Bold").click();
	await expect(button("Bold")).toHaveAttribute("aria-pressed", "false");
	await expect(button("Code")).toHaveAttribute("aria-pressed", "true");
	await expect.poll(() => listTexts(owner, pageId)).toEqual(["[*~~`Giới thiệu`~~*](bg:gray) ứng dụng"]);

	await select(field, 11, 19);
	await field.press("Control+K");
	const address = page.getByLabel("Link address");
	await expect(address).toBeFocused();
	await address.fill("taskmanly.app/docs");
	await address.press("Enter");
	await expect(field).toBeFocused();
	await expect(button("Link")).toHaveAttribute("aria-pressed", "true");
	await field.blur();
	const link = page.getByRole("link", { name: "ứng dụng" });
	await expect(link).toHaveAttribute("href", "https://taskmanly.app/docs");
	await expect(page.locator("code", { hasText: "Giới thiệu" })).toBeVisible();
	await page.close();
});

test("types, undoes, copies and splits formatted text", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline typing");
	const first = await addBlock(owner, pageId, "TEXT", "**GET** /users");
	const second = await addBlock(owner, pageId, "TEXT", "x");
	const page = await open(owner, pageId);
	const source = fieldOf(page, first);
	const target = fieldOf(page, second);

	await select(source, 0, 8);
	await source.press("Control+C");
	await target.focus();
	await target.press("Control+A");
	await target.press("Control+V");
	await expect(target).toHaveValue("GET /use");
	await target.pressSequentially(" và **đậm** 2 * 3 * 4");
	await expect(target).toHaveValue("GET /use và đậm 2 * 3 * 4");
	await expect.poll(() => listTexts(owner, pageId)).toEqual([
		"**GET** /users",
		"**GET** /use và **đậm** 2 \\* 3 \\* 4",
	]);

	await select(target, 0, 3);
	await target.press("Control+B");
	await expect(page.getByRole("button", { name: "Bold", exact: true })).toHaveAttribute("aria-pressed", "false");
	await target.press("Control+Z");
	await expect(page.getByRole("button", { name: "Bold", exact: true })).toHaveAttribute("aria-pressed", "true");

	await select(target, 14);
	await target.press("Enter");
	await expect.poll(() => listTexts(owner, pageId)).toEqual([
		"**GET** /users",
		"**GET** /use và **đậ**",
		"**m** 2 \\* 3 \\* 4",
	]);
	await page.close();
});

test("types Vietnamese inside bold text without losing or repeating letters", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline telex");
	const block = await addBlock(owner, pageId, "TEXT", "một **chữ** nữa");
	const page = await open(owner, pageId);
	const field = fieldOf(page, block);

	await select(field, 7);
	await page.keyboard.type(" vie");
	await page.keyboard.press("Backspace");
	await page.keyboard.insertText("ê");
	await page.keyboard.type("t");
	await page.keyboard.press("Backspace");
	await page.keyboard.press("Backspace");
	await page.keyboard.insertText("ết");
	await expect(field).toHaveValue("một chữ viết nữa");

	const input = await owner.context.newCDPSession(page);
	await page.keyboard.type(" ");
	for (const text of ["t", "ti", "tiê", "tiên", "tiêng", "tiếng"]) {
		await input.send("Input.imeSetComposition", {
			text,
			selectionStart: text.length,
			selectionEnd: text.length,
		});
	}
	await input.send("Input.insertText", { text: "tiếng" });
	await expect(field).toHaveValue("một chữ viết tiếng nữa");
	expect(await caretOf(field)).toBe("một chữ viết tiếng".length);
	await expect.poll(() => listTexts(owner, pageId)).toEqual(["một **chữ viết tiếng** nữa"]);
	await page.close();
});

test("keeps a long heading and its formatting in step on a phone", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline phone");
	const block = await addBlock(
		owner,
		pageId,
		"HEADER",
		"**Tài liệu** tích hợp [đăng nhập Meta](color:red) cho *người mới* bắt đầu",
		{ level: 1 },
	);
	const page = await open(owner, pageId, { width: 390, height: 844 });
	const field = fieldOf(page, block);

	await field.focus();
	await field.press("End");
	await expect.poll(async () => (await measureLayer(field)).scroll[1]).toBeGreaterThan(50);
	const { scroll, characters, right } = await measureLayer(field);
	expect(scroll[0]).toBe(scroll[1]);
	const visible = characters
		.map((character, index) => ({ ...character, index }))
		.filter(({ x, width }) => x > 40 && x + width < right && width > 3);
	const { x, y, index } = visible[Math.floor(visible.length / 2)];
	await page.mouse.click(x + 1, y);
	expect(await caretOf(field)).toBe(index);
	await page.close();
});

test("draws the formatting in the dark theme instead of the plain text of the field", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline dark");
	const source = "**đậm** [chữ màu xanh lá](color:green)";
	const blocks = [
		await addBlock(owner, pageId, "HEADER", source, { level: 1 }),
		await addBlock(owner, pageId, "TEXT", source),
		await addBlock(owner, pageId, "BULLETED_LIST", source),
		await addBlock(owner, pageId, "TODO", source),
		await addBlock(owner, pageId, "QUOTE", source),
		await addBlock(owner, pageId, "CALLOUT", source),
	];
	const page = await open(owner, pageId);

	for (const theme of ["light", "dark"]) {
		await page.evaluate((value) => {
			localStorage.setItem("theme", value);
			window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: value }));
		}, theme);
		for (const block of blocks) {
			const field = fieldOf(page, block);
			await field.focus();
			await expect(field).toHaveValue("đậm chữ màu xanh lá");
			await expect(field).toHaveCSS("color", "rgba(0, 0, 0, 0)");
		}
	}
	await page.evaluate(() => localStorage.removeItem("theme"));
	await page.close();
});

test("shows another tab the formatting of a line that is being edited", async ({ owner }) => {
	test.setTimeout(120_000);
	const pageId = await createPage(owner, "Inline realtime");
	const block = await addBlock(owner, pageId, "TEXT", "**Giới thiệu** ứng dụng");
	const writer = await open(owner, pageId);
	const reader = await open(owner, pageId);
	await expect(reader.locator("strong", { hasText: "Giới thiệu" })).toBeVisible();
	await reader.waitForTimeout(2_000);

	const field = fieldOf(writer, block);
	await select(field, 4);
	await field.pressSequentially(" lại");

	await expect(reader.locator("strong", { hasText: "Giới lại thiệu" })).toBeVisible({ timeout: PUSH_DEADLINE_MS });
	await expect(reader.getByText("**")).toHaveCount(0);
	await writer.close();
	await reader.close();
});
