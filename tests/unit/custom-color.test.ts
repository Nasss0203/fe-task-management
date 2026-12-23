import { describe, expect, it } from "vitest";

import { getBlockColorProps, getInlineColorStyle } from "@/entities/page-block/lib/block-colors";
import { type CustomColor, getTextOn, getTextOnPage, isReadable, parseHexColor } from "@/entities/page-block/lib/custom-color";
import { decodeInline, encodeInline, setStyle } from "@/entities/page-block/lib/inline-runs";
import { parseInlineMarks } from "@/entities/page-block/lib/parse-inline-marks";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";

const SAMPLES: CustomColor[] = ["#000000", "#ffffff", "#ffff00", "#0000ff", "#1a7f5a", "#767676", "#777777", "#ff0000", "#191919", "#fef9c3"];

const readPageColors = (value: string) => {
	const [, light, dark] = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value) ?? [];
	return { light: light as CustomColor, dark: dark as CustomColor };
};

describe("custom colors", () => {
	it("only reads a # and six hex digits", () => {
		expect(parseHexColor("#1A7F5a")).toBe("#1a7f5a");
		for (const value of ["#12", "#fff", "#gggggg", "#1a7f5a80", "1a7f5a", "#1a7f5a;", "#1a7f5a\n", "red;", "", null, undefined, 3, ["#1a7f5a"]]) {
			expect(parseHexColor(value), String(value)).toBeNull();
			expect(getBlockColorProps(PageBlockType.TEXT, { text_color: value, background_color: value })).toBeNull();
		}
	});

	it.each(SAMPLES)("puts readable black or white text on %s", (background) => {
		expect(isReadable(getTextOn(background), background)).toBe(true);
	});

	it.each(SAMPLES)("keeps %s as text on a page unless it cannot be read there", (text) => {
		const { light, dark } = readPageColors(getTextOnPage(text));
		expect(isReadable(light, "#ffffff")).toBe(true);
		expect(isReadable(dark, "#191919")).toBe(true);
		expect(light === text).toBe(isReadable(text, "#ffffff"));
		expect(dark === text).toBe(isReadable(text, "#191919"));
	});

	it("changes an unreadable text color no more than needed", () => {
		expect(getTextOnPage("#ffff00")).toBe("light-dark(#7a7a00, #ffff00)");
		expect(isReadable("#7f7f00", "#ffffff")).toBe(false);
		expect(getTextOnPage("#1e3a8a")).toMatch(/^light-dark\(#1e3a8a, /);
	});

	it("gives a custom background the matching theme and readable text", () => {
		const dark = getBlockColorProps(PageBlockType.SECTION, { background_color: "#1A3A2A" });
		expect(dark?.className.split(" ")).toContain("dark");
		expect(dark?.style).toMatchObject({
			backgroundColor: "#1a3a2a",
			"--background": "#1a3a2a",
			"--card": "#1a3a2a",
			color: "#ffffff",
			"--foreground": "#ffffff",
			"--block-muted-foreground": "#ffffff",
			"--primary": "#ffffff",
		});
		const light = getBlockColorProps(PageBlockType.DATABASE_VIEW, { background_color: "#fde68a" });
		expect(light?.className.split(" ")).toEqual(["rounded-lg", "px-4", "py-3", "on-light"]);
		expect(light?.style).toMatchObject({ color: "#000000", "--foreground": "#000000" });
		expect(getBlockColorProps(PageBlockType.SECTION, { background_color: "green" })?.className).toBe("rounded-lg");
	});

	it("keeps both custom colors exactly as chosen when a block has two", () => {
		expect(getBlockColorProps(PageBlockType.TEXT, { text_color: "#ffff00", background_color: "#ffffff" })?.style).toMatchObject({
			color: "#ffff00",
			"--foreground": "#ffff00",
			backgroundColor: "#ffffff",
		});
		expect(getBlockColorProps(PageBlockType.TEXT, { text_color: "#ffff00", background_color: "green" })?.style).toMatchObject({
			color: "light-dark(#7a7a00, #ffff00)",
		});
	});
});

describe("custom colors inside a text", () => {
	it("reads, writes and nests them like the palette", () => {
		expect(parseInlineMarks("[GET](color:#1A7F5A) /users")).toEqual([
			{ type: "color", key: "text_color", color: "#1a7f5a", children: [{ type: "text", text: "GET" }] },
			{ type: "text", text: " /users" },
		]);
		const runs = setStyle(decodeInline("GET /users"), 0, 3, { text_color: "#1a7f5a", background_color: "#ffee00" });
		expect(encodeInline(runs)).toBe("[[GET](color:#1a7f5a)](bg:#ffee00) /users");
		expect(decodeInline(encodeInline(runs))).toEqual(runs);
	});

	it.each(["[GET](color:#fff)", "[GET](color:#gggggg)", "[GET](color:#1a7f5a80)", "[GET](color:#1a7f5a;x)"])("shows %s as it was typed", (value) => {
		expect(parseInlineMarks(value)).toEqual([{ type: "text", text: value }]);
	});

	it("keeps a link with a # in its address", () => {
		expect(parseInlineMarks("[docs](https://x.dev/#1a7f5a)")).toEqual([
			{ type: "link", href: "https://x.dev/#1a7f5a", children: [{ type: "text", text: "docs" }] },
		]);
	});

	it("picks the text color from the background only when none was chosen", () => {
		expect(getInlineColorStyle({ background_color: "#111111" })).toEqual({ backgroundColor: "#111111", color: "#ffffff" });
		expect(getInlineColorStyle({ background_color: "#111111", text_color: "#222222" })).toEqual({ backgroundColor: "#111111", color: "#222222" });
		expect(getInlineColorStyle({ background_color: "green" })).toEqual({ backgroundColor: "var(--block-bg-green)" });
		expect(getInlineColorStyle({ text_color: "red" })).toEqual({ color: "var(--block-text-red)" });
		expect(getInlineColorStyle({})).toEqual({});
	});
});
