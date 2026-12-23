import { BLOCK_COLORS, type BlockColor, type BlockColorKey } from "./block-colors";
import { HEX_COLOR_PATTERN } from "./custom-color";

export const INLINE_COLOR_PREFIX = {
	text_color: "color",
	background_color: "bg",
} as const satisfies Record<BlockColorKey, string>;

export interface InlineColorMark {
	key: BlockColorKey;
	color: BlockColor;
	start: number;
	contentEnd: number;
	end: number;
}

export interface BracketPair {
	open: number | null;
	close: number | null;
}

const TOKEN = new RegExp(
	[
		"\\\\[\\\\*~`[\\]()_]",
		"`[^`]+`",
		`\\]\\((color|bg):(${BLOCK_COLORS.join("|")}|${HEX_COLOR_PATTERN})\\)`,
		"[[\\]]",
	].join("|"),
	"g",
);

export function scanBrackets(text: string): {
	colors: InlineColorMark[];
	plain: BracketPair[];
} {
	const openings: number[] = [];
	const colors: InlineColorMark[] = [];
	const plain: BracketPair[] = [];

	for (const { 0: token, 1: prefix, 2: color, index } of text.matchAll(TOKEN)) {
		if (token === "[") openings.push(index);
		if (!token.startsWith("]")) continue;

		const open = openings.pop() ?? null;
		if (prefix && open !== null && open + 1 < index) {
			colors.push({
				key: prefix === "bg" ? "background_color" : "text_color",
				color: color.toLowerCase() as BlockColor,
				start: open,
				contentEnd: index,
				end: index + token.length,
			});
		} else {
			plain.push({ open, close: index });
		}
	}

	return {
		colors,
		plain: [...plain, ...openings.map((open) => ({ open, close: null }))],
	};
}

export function stripInlineColors(text: string): string {
	const cuts = scanBrackets(text)
		.colors.flatMap((mark) => [
			[mark.start, mark.start + 1],
			[mark.contentEnd, mark.end],
		])
		.sort(([a], [b]) => a - b);

	let result = "";
	let last = 0;
	for (const [from, to] of cuts) {
		result += text.slice(last, from);
		last = to;
	}
	return result + text.slice(last);
}
