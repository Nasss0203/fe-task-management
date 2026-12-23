import { describe, expect, it } from "vitest";

import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import {
	buildPageMarkdown,
	getMarkdownFileName,
} from "@/entities/page-block/lib/build-page-markdown";
import {
	PageBlockType,
	type PageBlock,
} from "@/entities/page-block/model/page-block.types";

const PAGE_ID = "11111111-1111-1111-1111-111111111111";
const USER_ID = "22222222-2222-2222-2222-222222222222";

let order = 0;
const block = (
	type: PageBlockType,
	content: Record<string, unknown> | null = null,
	extra: Partial<PageBlock> = {},
): PageBlock => ({
	id: extra.id ?? `b${order}`,
	page_id: "page",
	parent_block_id: null,
	type,
	title: null,
	position_x: null,
	position_y: null,
	width: null,
	height: null,
	order_index: order++,
	content,
	style_config: null,
	data_config: null,
	created_by: "user",
	is_open: true,
	created_at: "",
	updated_at: "",
	deleted_at: null,
	deleted_by: null,
	...extra,
});

const options = {
	pageUrl: (pageId: string) => `https://app.test/page/${pageId}`,
	pageTitle: (pageId: string) => (pageId === PAGE_ID ? "Roadmap 2026" : undefined),
	databaseName: (databaseId: string) => (databaseId === "db1" ? "Release Tasks" : undefined),
};

const render = (blocks: PageBlock[], title = "Kế hoạch") =>
	buildPageMarkdown(title, buildPageBlockTree(blocks), options);

describe("buildPageMarkdown", () => {
	it("writes only the title for an empty page", () => {
		expect(render([], "  ")).toBe("# Untitled\n");
	});

	it("maps headings one level below the page title and keeps inline marks", () => {
		const markdown = render([
			block(PageBlockType.HEADER, { text: "Mục tiêu" }),
			block(PageBlockType.HEADER, { text: "Chi tiết" }, { style_config: { level: 3 } }),
			block(PageBlockType.TEXT, { text: `Việc **gấp** của @[Lan](user:${USER_ID})` }),
		]);

		expect(markdown).toBe(
			"# Kế hoạch\n\n## Mục tiêu\n\n#### Chi tiết\n\nViệc **gấp** của @Lan\n",
		);
	});

	it("drops the color syntax and keeps the text, like the workspace export", () => {
		expect(
			render(
				[
					block(PageBlockType.HEADER, { text: "[Users](color:blue) API" }),
					block(PageBlockType.TEXT, { text: "[**GET**](color:green) /users/[id]" }),
					block(PageBlockType.BULLETED_LIST, {
						text: "[DELETE /users/{id}](bg:red)",
					}),
					block(PageBlockType.CODE, {
						text: "[GET](color:green)",
						language: "md",
					}),
				],
				"Trang",
			),
		).toBe(
			[
				"# Trang",
				"",
				"## Users API",
				"",
				"**GET** /users/[id]",
				"",
				"- DELETE /users/{id}",
				"",
				"```md",
				"[GET](color:green)",
				"```",
				"",
			].join("\n"),
		);
	});

	it("shows only the text of a colored heading in the table of contents", () => {
		const roots = buildPageBlockTree([
			block(PageBlockType.TABLE_OF_CONTENTS),
			block(PageBlockType.HEADER, { text: "[GET](color:green) /users/[id]" }),
		]);

		expect(roots[0].toc_headings).toEqual([
			expect.objectContaining({ text: "GET /users/[id]" }),
		]);
	});

	it("links page mentions to the app with the current page title", () => {
		const otherPage = "33333333-3333-3333-3333-333333333333";
		const markdown = render([
			block(PageBlockType.TEXT, { text: `Xem @[page](page:${PAGE_ID}) và @[page](page:${otherPage})` }),
		]);

		expect(markdown).toContain(
			`Xem [Roadmap 2026](https://app.test/page/${PAGE_ID}) và [page](https://app.test/page/${otherPage})`,
		);
	});

	it("writes database mentions as @ and the current database name", () => {
		const tasks = "66666666-6666-4666-8666-666666666666";
		const gone = "77777777-7777-4777-8777-777777777777";
		const markdown = buildPageMarkdown(
			"Kế hoạch",
			buildPageBlockTree([
				block(PageBlockType.TEXT, {
					text: `Xem @[database](database:${tasks}) và @[database](database:${gone})`,
				}),
			]),
			{ ...options, databaseName: (id) => (id === tasks ? "Release Tasks" : undefined) },
		);

		expect(markdown).toContain("Xem @Release Tasks và @Database");
	});

	it("numbers lists, nests children and keeps list items together", () => {
		const markdown = render([
			block(PageBlockType.NUMBERED_LIST, { text: "Một" }, { id: "n1" }),
			block(PageBlockType.BULLETED_LIST, { text: "Con" }, { parent_block_id: "n1" }),
			block(PageBlockType.NUMBERED_LIST, { text: "Hai" }),
			block(PageBlockType.TODO, { text: "Xong", checked: true }),
			block(PageBlockType.TODO, { text: "Chưa", checked: false }),
		]);

		expect(markdown).toBe(
			"# Kế hoạch\n\n1. Một\n\n   - Con\n2. Hai\n- [x] Xong\n- [ ] Chưa\n",
		);
	});

	it("writes toggles with their children indented", () => {
		const markdown = render([
			block(PageBlockType.TOGGLE, { text: "Chi tiết" }, { id: "t1" }),
			block(PageBlockType.TEXT, { text: "Bên trong" }, { parent_block_id: "t1" }),
		]);

		expect(markdown).toBe("# Kế hoạch\n\n- Chi tiết\n\n  Bên trong\n");
	});

	it("fences code with more backticks than the code contains", () => {
		const markdown = render([
			block(PageBlockType.CODE, { text: "const a = 1;\n```inner```", language: "typescript" }),
			block(PageBlockType.MERMAID, { text: "graph TD;A-->B" }),
		]);

		expect(markdown).toContain("````typescript\nconst a = 1;\n```inner```\n````");
		expect(markdown).toContain("```mermaid\ngraph TD;A-->B\n```");
	});

	it("writes simple tables and escapes pipes and line breaks", () => {
		const markdown = render([
			block(PageBlockType.TABLE_SIMPLE, {
				hasHeaderRow: true,
				rows: [
					{ id: "r1", cells: [{ id: "c1", text: "Tên" }, { id: "c2", text: "Ghi chú" }] },
					{ id: "r2", cells: [{ id: "c3", text: "A|B" }, { id: "c4", text: "dòng 1\ndòng 2" }] },
				],
			}),
		]);

		expect(markdown).toContain("| Tên | Ghi chú |\n| --- | --- |\n| A\\|B | dòng 1<br>dòng 2 |");
	});

	it("adds an empty header row when the table has none", () => {
		const markdown = render([
			block(PageBlockType.TABLE_SIMPLE, {
				hasHeaderRow: false,
				rows: [{ id: "r1", cells: [{ id: "c1", text: "x" }] }],
			}),
		]);

		expect(markdown).toContain("|  |\n| --- |\n| x |");
	});

	it("links external media but only names uploaded files", () => {
		const markdown = render([
			block(PageBlockType.IMAGE, { url: "https://cdn.test/a.png", caption: "Sơ đồ" }),
			block(PageBlockType.IMAGE, { url: "", attachmentId: "att1", caption: "Ảnh nội bộ" }),
			block(PageBlockType.VIDEO, { url: "https://youtu.be/x", attachmentId: null }),
			block(PageBlockType.FILE, { attachmentId: "att2", fileName: "bao-cao.pdf" }),
		]);

		expect(markdown).toContain("![Sơ đồ](https://cdn.test/a.png)");
		expect(markdown).toContain("[Ảnh: Ảnh nội bộ]");
		expect(markdown).toContain("[https://youtu.be/x](https://youtu.be/x)");
		expect(markdown).toContain("[File: bao-cao.pdf]");
		expect(markdown).not.toContain("att1");
	});

	it("names database views and links embeds", () => {
		const markdown = render([
			block(PageBlockType.DATABASE_VIEW, null, { data_config: { database_id: "db1", view_id: "v1" } }),
			block(PageBlockType.DATABASE_VIEW, null, { data_config: { database_id: "db2", view_id: "v2" } }),
			block(PageBlockType.BOOKMARK, { url: "https://example.com" }),
		]);

		expect(markdown).toContain("**Release Tasks** (database: xuất riêng bằng Export CSV)");
		expect(markdown).toContain("**Database** (database: xuất riêng bằng Export CSV)");
		expect(markdown).toContain("[https://example.com](https://example.com)");
	});

	it("flattens columns, quotes callouts and skips buttons and unknown types", () => {
		const markdown = render([
			block(PageBlockType.COLUMN_LIST, null, { id: "cl" }),
			block(PageBlockType.COLUMN, null, { id: "c1", parent_block_id: "cl" }),
			block(PageBlockType.TEXT, { text: "Cột trái" }, { parent_block_id: "c1" }),
			block(PageBlockType.CALLOUT, { text: "Chú ý" }, { style_config: { tone: "warning" } }),
			block(PageBlockType.BUTTON, { text: "Bấm" }),
			block("UNKNOWN" as PageBlockType, { text: "?" }),
		]);

		expect(markdown).toBe("# Kế hoạch\n\nCột trái\n\n> ⚠️ Chú ý\n");
	});

	it("skips empty text, list, heading, quote and callout blocks", () => {
		const markdown = render([
			block(PageBlockType.NUMBERED_LIST, { text: "Một" }),
			block(PageBlockType.NUMBERED_LIST, { text: "" }),
			block(PageBlockType.HEADER, { text: " " }),
			block(PageBlockType.QUOTE, { text: "" }),
			block(PageBlockType.CALLOUT, { text: "" }),
			block(PageBlockType.TEXT, { text: "" }),
			block(PageBlockType.TOGGLE, { text: "" }, { id: "t1" }),
			block(PageBlockType.TEXT, { text: "Trong toggle" }, { parent_block_id: "t1" }),
		]);

		expect(markdown).toBe("# Kế hoạch\n\n1. Một\n- \n\n  Trong toggle\n");
	});

	it("escapes text that would otherwise become markdown structure", () => {
		const markdown = render([
			block(PageBlockType.TEXT, { text: "# không phải heading" }),
			block(PageBlockType.TEXT, { text: "- không phải list" }),
		]);

		expect(markdown).toContain("\\# không phải heading\n\n\\- không phải list");
	});
});

describe("getMarkdownFileName", () => {
	it("drops characters files cannot use", () => {
		expect(getMarkdownFileName("Kế hoạch: Q4/2026")).toBe("Kế hoạch Q42026.md");
		expect(getMarkdownFileName("")).toBe("Untitled.md");
	});
});
