import { describe, expect, it } from "vitest";

import {
	hasInlineMarks,
	parseInlineMarks,
} from "@/entities/page-block/lib/parse-inline-marks";
import { getShortcutMark } from "@/entities/page-block/lib/inline-runs";

describe("parseInlineMarks", () => {
	it("parses a database mention token by id only", () => {
		const tasks = "66666666-6666-4666-8666-666666666666";
		expect(parseInlineMarks(`See @[database](database:${tasks.toUpperCase()}).`)).toEqual([
			{ type: "text", text: "See " },
			{ type: "database-mention", databaseId: tasks },
			{ type: "text", text: "." },
		]);
	});

	it("parses a page mention token by id only", () => {
		const plan = "33333333-3333-4333-8333-333333333333";
		expect(parseInlineMarks(`See @[page](page:${plan.toUpperCase()})!`)).toEqual([
			{ type: "text", text: "See " },
			{ type: "page-mention", pageId: plan },
			{ type: "text", text: "!" },
		]);
		expect(parseInlineMarks("@[page](page:abc)")).toEqual([
			{ type: "text", text: "@[page](page:abc)" },
		]);
	});

	it("parses a mention token, also inside other marks", () => {
		const lan = "11111111-1111-4111-8111-111111111111";
		expect(parseInlineMarks(`Hi @[Lan](user:${lan}) **@[Lan](user:${lan})**`)).toEqual([
			{ type: "text", text: "Hi " },
			{ type: "mention", name: "Lan", userId: lan },
			{ type: "text", text: " " },
			{ type: "bold", children: [{ type: "mention", name: "Lan", userId: lan }] },
		]);
		expect(hasInlineMarks(`@[Lan](user:${lan})`)).toBe(true);
		expect(parseInlineMarks("mail @[Lan](user:abc)")).toEqual([
			{ type: "text", text: "mail @[Lan](user:abc)" },
		]);
	});

	it("parses bold, italic, strike, code and links", () => {
		expect(
			parseInlineMarks(
				"a **b** *c* ~~d~~ `e*f` [g](https://x.dev) https://y.dev/z.",
			),
		).toEqual([
			{ type: "text", text: "a " },
			{ type: "bold", children: [{ type: "text", text: "b" }] },
			{ type: "text", text: " " },
			{ type: "italic", children: [{ type: "text", text: "c" }] },
			{ type: "text", text: " " },
			{ type: "strike", children: [{ type: "text", text: "d" }] },
			{ type: "text", text: " " },
			{ type: "code", text: "e*f" },
			{ type: "text", text: " " },
			{
				type: "link",
				href: "https://x.dev",
				children: [{ type: "text", text: "g" }],
			},
			{ type: "text", text: " " },
			{
				type: "link",
				href: "https://y.dev/z",
				children: [{ type: "text", text: "https://y.dev/z" }],
			},
			{ type: "text", text: "." },
		]);
	});

	it("nests marks and keeps unclosed or escaped markers literal", () => {
		expect(parseInlineMarks("**bold *both***")).toEqual([
			{
				type: "bold",
				children: [
					{ type: "text", text: "bold " },
					{ type: "italic", children: [{ type: "text", text: "both" }] },
				],
			},
		]);
		expect(parseInlineMarks("2 * 3 = 6, \\*not\\* and **open")).toEqual([
			{ type: "text", text: "2 * 3 = 6, *not* and **open" },
		]);
	});

	it("ends bold before an italic that touches it, and the other way round", () => {
		const bold = { type: "bold", children: [{ type: "text", text: "a" }] };
		const italic = { type: "italic", children: [{ type: "text", text: "b" }] };
		expect(parseInlineMarks("**a***b*")).toEqual([bold, italic]);
		expect(parseInlineMarks("*b***a**")).toEqual([italic, bold]);
	});

	it("ignores markers inside code and escaped ones when it looks for the end", () => {
		expect(parseInlineMarks("**a `**` b\\\\**")).toEqual([
			{
				type: "bold",
				children: [
					{ type: "text", text: "a " },
					{ type: "code", text: "**" },
					{ type: "text", text: " b\\" },
				],
			},
		]);
	});

	it("does not turn unsafe link targets into links", () => {
		expect(hasInlineMarks("[x](javascript:alert(1))")).toBe(false);
	});
});

describe("getShortcutMark", () => {
	const key = (k: string, extra = {}) => ({
		key: k,
		ctrlKey: true,
		metaKey: false,
		shiftKey: false,
		altKey: false,
		...extra,
	});

	it("maps Notion shortcuts", () => {
		expect(getShortcutMark(key("b"))).toBe("bold");
		expect(getShortcutMark(key("K", { ctrlKey: false, metaKey: true }))).toBe(
			"link",
		);
		expect(getShortcutMark(key("S", { shiftKey: true }))).toBe("strike");
		expect(getShortcutMark(key("b", { ctrlKey: false }))).toBeNull();
	});
});
