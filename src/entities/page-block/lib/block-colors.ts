import type { CSSProperties } from "react";

import { PageBlockType } from "../model/page-block.types";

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

export type BlockColor = (typeof BLOCK_COLORS)[number];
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

export function getBlockColor(
	styleConfig: StyleConfig,
	key: BlockColorKey,
): BlockColor | null {
	return BLOCK_COLORS.find((color) => color === styleConfig?.[key]) ?? null;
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
	if (background) {
		const value = `var(--block-bg-${background})`;
		Object.assign(style, SURFACES_ON_BACKGROUND, {
			backgroundColor: value,
			"--background": value,
			"--card": value,
		});
	}
	if (text) {
		const value = `var(--block-text-${text})`;
		style.color = value;
		style["--foreground"] = value;
		style["--secondary-foreground"] = value;
		if (type === PageBlockType.DIVIDER) style["--border"] = value;
	}

	return {
		className: background ? `rounded-lg${getPadding(type)}` : "",
		style: style as CSSProperties,
	};
}
