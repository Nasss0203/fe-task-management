import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
	BLOCK_COLORS,
	getBlockColor,
	getBlockColorProps,
	keepBlockColors,
	setBlockColor,
} from "@/entities/page-block/lib/block-colors";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const blend = (top: string, bottom: string, alpha: number) =>
	`#${channels(top)
		.map((value, index) => Math.round(value * alpha + channels(bottom)[index] * (1 - alpha)).toString(16).padStart(2, "0"))
		.join("")}`;

const linear = (hex: string) =>
	channels(hex).map((value) => {
		const part = value / 255;
		return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	});

function luminance(hex: string) {
	const [red, green, blue] = linear(hex);
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string) {
	const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
	return (light + 0.05) / (dark + 0.05);
}

function oklab(hex: string) {
	const [red, green, blue] = linear(hex);
	const [l, m, s] = [
		0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
		0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
		0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
	].map(Math.cbrt);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}

function readPalette(index: 0 | 1) {
	const css = readFileSync("src/app/globals.css", "utf8");
	const hexOf = (name: string) => [...css.matchAll(new RegExp(`\\s${name}: (#[0-9a-f]{6});`, "g"))][index][1];
	return BLOCK_COLORS.map((color) => ({ color, text: hexOf(`--block-text-${color}`), background: hexOf(`--block-bg-${color}`) }));
}

describe("block colors", () => {
	it("treats a missing or unknown color as the default", () => {
		for (const value of [undefined, null, "violet", "", 3, "constructor"]) {
			expect(getBlockColor({ text_color: value }, "text_color")).toBeNull();
			expect(getBlockColorProps(PageBlockType.TEXT, { text_color: value, background_color: value })).toBeNull();
		}
		expect(getBlockColorProps(PageBlockType.TEXT, null)).toBeNull();
	});

	it("sets one color and keeps the other style keys", () => {
		const block = { type: PageBlockType.HEADER, style_config: { level: 2, background_color: "blue" } };
		expect(setBlockColor(block, "text_color", "green")).toEqual({ level: 2, background_color: "blue", text_color: "green" });
		expect(setBlockColor(block, "background_color", null)).toEqual({ level: 2 });
		expect(block.style_config).toEqual({ level: 2, background_color: "blue" });
	});

	it("drops the old tone of a section, not of a callout, when its background changes", () => {
		const style_config = { tone: "info", text_color: "red" };
		expect(setBlockColor({ type: PageBlockType.SECTION, style_config }, "background_color", null)).toEqual({ text_color: "red" });
		expect(setBlockColor({ type: PageBlockType.SECTION, style_config }, "text_color", null)).toEqual({ tone: "info" });
		expect(setBlockColor({ type: PageBlockType.CALLOUT, style_config }, "background_color", "pink")).toEqual({
			tone: "info",
			text_color: "red",
			background_color: "pink",
		});
	});

	it("carries only valid colors over to a new block type", () => {
		expect(keepBlockColors({ level: 1, text_color: "red", background_color: "violet" }, { level: 2 })).toEqual({ level: 2, text_color: "red" });
		expect(keepBlockColors({ level: 1 }, null)).toBeNull();
		expect(keepBlockColors(null, { level: 3 })).toEqual({ level: 3 });
	});

	it("colors the line of a divider and only the background of a database", () => {
		expect(getBlockColorProps(PageBlockType.DIVIDER, { text_color: "blue" })?.style).toMatchObject({ "--border": "var(--block-text-blue)" });
		expect(getBlockColorProps(PageBlockType.TEXT, { text_color: "blue" })?.style).not.toHaveProperty("--border");
		expect(getBlockColorProps(PageBlockType.DATABASE_VIEW, { text_color: "blue" })).toBeNull();
		expect(getBlockColorProps(PageBlockType.DATABASE_VIEW, { text_color: "blue", background_color: "green" })?.style).toEqual(
			getBlockColorProps(PageBlockType.TEXT, { background_color: "green" })?.style,
		);
	});

	it("tints every surface inside a block with a background, and nothing inside a block without one", () => {
		const style = getBlockColorProps(PageBlockType.DATABASE_VIEW, { background_color: "green" })?.style;
		expect(style).toMatchObject({
			backgroundColor: "var(--block-bg-green)",
			"--background": "var(--block-bg-green)",
			"--card": "var(--block-bg-green)",
			"--muted-foreground": "var(--block-muted-foreground)",
		});
		for (const name of ["--border", "--input", "--muted", "--accent", "--secondary", "--sidebar-accent", "--faint"]) {
			expect(style, name).toHaveProperty(name, expect.stringMatching(/^color-mix\(in oklab, var\(--block-muted-foreground\) \d+%, transparent\)$/));
		}
		expect(Object.keys(getBlockColorProps(PageBlockType.TEXT, { text_color: "red" })?.style ?? {})).toEqual(["color", "--foreground", "--secondary-foreground"]);
	});

	it("keeps the line color of a divider that also has a background", () => {
		expect(getBlockColorProps(PageBlockType.DIVIDER, { text_color: "blue", background_color: "green" })?.style).toMatchObject({
			"--border": "var(--block-text-blue)",
			"--card": "var(--block-bg-green)",
		});
	});

	it("gives large blocks more room and leaves lines of text where they were", () => {
		const classNameOf = (type: PageBlockType) => getBlockColorProps(type, { background_color: "green" })?.className;
		for (const type of [PageBlockType.DATABASE_VIEW, PageBlockType.TABLE_SIMPLE, PageBlockType.COLUMN_LIST, PageBlockType.IMAGE, PageBlockType.EMBED, PageBlockType.TWEET]) {
			expect(classNameOf(type), type).toBe("rounded-lg px-4 py-3");
		}
		for (const type of [PageBlockType.TEXT, PageBlockType.HEADER, PageBlockType.TODO, PageBlockType.BULLETED_LIST]) {
			expect(classNameOf(type), type).toBe("rounded-lg px-2 py-1");
		}
		expect(classNameOf(PageBlockType.SECTION)).toBe("rounded-lg");
		expect(classNameOf(PageBlockType.CALLOUT)).toBe("rounded-lg");
		expect(getBlockColorProps(PageBlockType.DATABASE_VIEW, { text_color: "red" })).toBeNull();
	});

	it.each([
		["light", 0],
		["dark", 1],
	])("stays readable on every background in %s mode", (_mode, index) => {
		const css = readFileSync("src/app/globals.css", "utf8");
		const hexOf = (name: string) => [...css.matchAll(new RegExp(`\\s${name}: (#[0-9a-f]{6});`, "g"))][index][1];
		const percentOf = (name: string) =>
			Number(/(\d+)%/.exec(String((getBlockColorProps(PageBlockType.TEXT, { background_color: "gray" })?.style as Record<string, string>)[name]))?.[1]) / 100;
		const muted = hexOf("--block-muted-foreground");
		const borders = BLOCK_COLORS.map((color) => {
			const background = hexOf(`--block-bg-${color}`);
			const on = (name: string) => blend(muted, background, percentOf(name));
			expect(contrast(hexOf("--foreground"), on("--sidebar-accent")), color).toBeGreaterThanOrEqual(4.5);
			expect(contrast(muted, on("--muted")), color).toBeGreaterThanOrEqual(4.5);
			return contrast(on("--border"), background);
		});
		expect(Math.min(...borders)).toBeGreaterThanOrEqual(1.25);
		expect(Math.max(...borders) - Math.min(...borders)).toBeLessThanOrEqual(0.1);
	});

	it("stands out from a white page, stays readable and tells the nine colors apart", () => {
		const palette = readPalette(0);
		for (const { color, text, background } of palette) {
			expect(contrast(background, "#ffffff"), color).toBeGreaterThanOrEqual(1.18);
			expect(contrast(text, background), color).toBeGreaterThanOrEqual(4.5);
			expect(contrast(text, "#ffffff"), color).toBeGreaterThanOrEqual(4.5);
			for (const other of palette.filter((entry) => entry.color !== color)) {
				expect(Math.hypot(...oklab(background).map((value, axis) => value - oklab(other.background)[axis])), `${color}/${other.color}`).toBeGreaterThanOrEqual(0.018);
			}
		}
	});

	it("keeps the dark palette", () => {
		expect(readPalette(1).map(({ text, background }) => `${text}/${background}`).join(" ")).toBe(
			"#9b9b9b/#2f2f2f #c49683/#4a3228 #d8a47f/#5c3b23 #d5ad6d/#564328 #6eae89/#243d30 #80a0d4/#143a4e #b389dd/#3c2d49 #dd83b1/#4e2c3c #e88482/#522e2a",
		);
	});

	it("lets the calendar read its colors from the block around it", () => {
		const css = readFileSync("src/widgets/database-view/ui/calendar-view.css", "utf8");
		const scope = /:root,\s*\.db-calendar \{([^}]*)\}/.exec(css)?.[1];
		expect(scope).toContain("--fc-forma-background: var(--background);");
		expect(scope).toContain("--fc-forma-border: var(--border);");
	});

	it("has a light and a dark value for every color in the stylesheet", () => {
		const css = readFileSync("src/app/globals.css", "utf8");
		const names = BLOCK_COLORS.flatMap((color) => [`--block-text-${color}`, `--block-bg-${color}`]);
		for (const name of [...names, "--block-muted-foreground"]) {
			expect(css.match(new RegExp(`${name}: #[0-9a-f]{6};`, "g")), name).toHaveLength(2);
		}
	});
});
