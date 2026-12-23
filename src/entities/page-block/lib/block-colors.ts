import type { CSSProperties } from "react";

import { PageBlockType } from "../model/page-block.types";
import {
	type CustomColor,
	getTextOn,
	getTextOnPage,
	parseHexColor,
} from "./custom-color";

export const BLOCK_COLORS = [
	"gray",
	"brown",
	"orange",
	"yellow",
	"green",
	"blue",
	"purple",
	"pink",
	"red",
] as const;

export const BLOCK_COLOR_KEYS = ["text_color", "background_color"] as const;

export type PaletteColor = (typeof BLOCK_COLORS)[number];
export type BlockColor = PaletteColor | CustomColor;
export type BlockColorKey = (typeof BLOCK_COLOR_KEYS)[number];

type StyleConfig = Record<string, unknown> | null | undefined;

const SELF_PADDED_TYPES = new Set<string>([
	PageBlockType.SECTION,
	PageBlockType.CALLOUT,
]);
const LARGE_TYPES = new Set<string>([
	PageBlockType.DATABASE_VIEW,
	PageBlockType.TABLE_SIMPLE,
	PageBlockType.COLUMN_LIST,
	PageBlockType.IMAGE,
	PageBlockType.VIDEO,
	PageBlockType.AUDIO,
	PageBlockType.FILE,
	PageBlockType.BOOKMARK,
	PageBlockType.EMBED,
	PageBlockType.FIGMA,
	PageBlockType.GITHUB_GIST,
	PageBlockType.GOOGLE_MAPS,
	PageBlockType.TWEET,
	PageBlockType.MERMAID,
]);

const tint = (percent: number) =>
	`color-mix(in oklab, var(--block-muted-foreground) ${percent}%, transparent)`;

const SURFACES_ON_BACKGROUND = {
	"--muted-foreground": "var(--block-muted-foreground)",
	"--faint": tint(80),
	"--border": tint(18),
	"--input": tint(26),
	"--muted": tint(9),
	"--accent": tint(9),
	"--secondary": tint(9),
	"--sidebar-accent": tint(14),
};

const TEXT_ON_CUSTOM_BACKGROUND = [
	"--foreground",
	"--secondary-foreground",
	"--block-muted-foreground",
	"--primary",
	"--destructive",
];

export const isCustomColor = (
	color: BlockColor | null | undefined,
): color is CustomColor => Boolean(color?.startsWith("#"));

export function getBlockColor(
	styleConfig: StyleConfig,
	key: BlockColorKey,
): BlockColor | null {
	const value = styleConfig?.[key];
	return BLOCK_COLORS.find((color) => color === value) ?? parseHexColor(value);
}

export function setBlockColor(
	block: { type: string; style_config: StyleConfig },
	key: BlockColorKey,
	color: BlockColor | null,
): Record<string, unknown> {
	const next = { ...block.style_config };
	delete next[key];
	if (block.type === PageBlockType.SECTION && key === "background_color") {
		delete next.tone;
	}
	return color ? { ...next, [key]: color } : next;
}

export function keepBlockColors(
	current: StyleConfig,
	next: StyleConfig,
): Record<string, unknown> | null {
	const kept = BLOCK_COLOR_KEYS.flatMap((key) => {
		const color = getBlockColor(current, key);
		return color ? [[key, color]] : [];
	});
	return kept.length > 0
		? { ...next, ...Object.fromEntries(kept) }
		: (next ?? null);
}

function getPadding(type: string): string {
	if (SELF_PADDED_TYPES.has(type)) return "";
	return LARGE_TYPES.has(type) ? " px-4 py-3" : " px-2 py-1";
}

const getBackgroundValue = (color: BlockColor) =>
	isCustomColor(color) ? color : `var(--block-bg-${color})`;

function getTextValue(
	color: BlockColor,
	background: BlockColor | null | undefined,
): string {
	if (!isCustomColor(color)) return `var(--block-text-${color})`;
	return isCustomColor(background) ? color : getTextOnPage(color);
}

export function getInlineColorStyle({
	text_color: text,
	background_color: background,
}: Partial<Record<BlockColorKey, BlockColor>>): CSSProperties {
	return {
		...(isCustomColor(background) && { color: getTextOn(background) }),
		...(background && { backgroundColor: getBackgroundValue(background) }),
		...(text && { color: getTextValue(text, background) }),
	};
}

export function getBlockColorProps(
	type: string,
	styleConfig: StyleConfig,
): { className: string; style: CSSProperties } | null {
	const text =
		type === PageBlockType.DATABASE_VIEW
			? null
			: getBlockColor(styleConfig, "text_color");
	const background = getBlockColor(styleConfig, "background_color");
	if (!text && !background) return null;

	const style: Record<string, string> = {};
	let theme = "";
	if (background) {
		const value = getBackgroundValue(background);
		Object.assign(style, SURFACES_ON_BACKGROUND, {
			backgroundColor: value,
			"--background": value,
			"--card": value,
		});
	}
	if (isCustomColor(background)) {
		const value = getTextOn(background);
		theme = value === "#ffffff" ? " dark" : " on-light";
		style.color = value;
		for (const name of TEXT_ON_CUSTOM_BACKGROUND) style[name] = value;
	}
	if (text) {
		const value = getTextValue(text, background);
		style.color = value;
		style["--foreground"] = value;
		style["--secondary-foreground"] = value;
		if (type === PageBlockType.DIVIDER) style["--border"] = value;
	}

	return {
		className: background ? `rounded-lg${getPadding(type)}${theme}` : "",
		style: style as CSSProperties,
	};
}
