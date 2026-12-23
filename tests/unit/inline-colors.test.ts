import { describe, expect, it } from "vitest";

import type { BlockColor, BlockColorKey } from "@/entities/page-block/lib/block-colors";
import { stripInlineColors } from "@/entities/page-block/lib/inline-colors";
import {
	type InlineNode,
	parseInlineMarks,
} from "@/entities/page-block/lib/parse-inline-marks";

const LAN = "11111111-1111-4111-8111-111111111111";
const text = (value: string): InlineNode => ({ type: "text", text: value });
const color = (
	name: BlockColor,
	children: InlineNode[],
	key: BlockColorKey = "text_color",
): InlineNode => ({ type: "color", key, color: name, children });

describe("parseInlineMarks with colors", () => {
	it("reads a text color, a background color and both together", () => {
		expect(parseInlineMarks("[GET](color:green) /users")).toEqual([
			color("green", [text("GET")]),
			text(" /users"),
		]);
		expect(parseInlineMarks("[GET](bg:red)")).toEqual([
			color("red", [text("GET")], "background_color"),
		]);
		expect(parseInlineMarks("[[GET](color:green)](bg:red)")).toEqual([
			color("red", [color("green", [text("GET")])], "background_color"),
		]);
	});

	it("nests with bold, code, links and mentions", () => {
		expect(
			parseInlineMarks(
				`[**GET** \`/users\` [docs](https://x.dev) @[Lan](user:${LAN})](color:blue)`,
			),
		).toEqual([
			color("blue", [
				{ type: "bold", children: [text("GET")] },
				text(" "),
				{ type: "code", text: "/users" },
				text(" "),
				{ type: "link", href: "https://x.dev", children: [text("docs")] },
				text(" "),
				{ type: "mention", name: "Lan", userId: LAN },
			]),
		]);
		expect(parseInlineMarks("**[GET](color:green)**")).toEqual([
			{ type: "bold", children: [color("green", [text("GET")])] },
		]);
		expect(parseInlineMarks("[the [API](color:red) docs](https://x.dev)")).toEqual([
			{
				type: "link",
				href: "https://x.dev",
				children: [text("the "), color("red", [text("API")]), text(" docs")],
			},
		]);
	});

	it("keeps brackets and braces inside the colored text", () => {
		expect(parseInlineMarks("[DELETE /users/[id]](color:red)")).toEqual([
			color("red", [text("DELETE /users/[id]")]),
		]);
		expect(parseInlineMarks("[PUT /users/{id} (v2)](color:red)")).toEqual([
			color("red", [text("PUT /users/{id} (v2)")]),
		]);
		expect(parseInlineMarks("[a\\] b](color:red)")).toEqual([
			color("red", [text("a] b")]),
		]);
	});

	it("ends a bare URL where a color starts", () => {
		expect(parseInlineMarks("https://x.dev/[users](color:red)")).toEqual([
			{
				type: "link",
				href: "https://x.dev/",
				children: [text("https://x.dev/")],
			},
			color("red", [text("users")]),
		]);
	});

	it.each([
		"[GET](color:violet)",
		"[GET](color:Green)",
		"[GET](style:green)",
		"[GET](color:green",
		"[](color:green)",
	])("shows %s as it was typed", (value) => {
		expect(parseInlineMarks(value)).toEqual([text(value)]);
		expect(stripInlineColors(value)).toBe(value);
	});

	it("stays fast when a stored text nests thousands of colors", () => {
		const value = `${"[".repeat(6_000)}x${"](color:red)".repeat(6_000)}`;
		const startedAt = performance.now();
		parseInlineMarks(value);
		expect(performance.now() - startedAt).toBeLessThan(1_000);
	});

	it("reads a backslash at the end of the text", () => {
		expect(parseInlineMarks("C:\\")).toEqual([text("C:\\")]);
		expect(parseInlineMarks("**C:\\ **")).toEqual([
			{ type: "bold", children: [text("C:\\ ")] },
		]);
	});

	it("still reads text stored before colors existed", () => {
		expect(parseInlineMarks("see [a [b](https://x.dev) and [1]")).toEqual([
			text("see "),
			{ type: "link", href: "https://x.dev", children: [text("a [b")] },
			text(" and [1]"),
		]);
	});
});
