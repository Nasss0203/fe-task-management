import type { BlockColor, BlockColorKey } from "./block-colors";
import {
	type BracketPair,
	type InlineColorMark,
	scanBrackets,
} from "./inline-colors";

export type InlineNode =
	| { type: "text"; text: string }
	| { type: "code"; text: string }
	| { type: "bold" | "italic" | "strike"; children: InlineNode[] }
	| { type: "link"; href: string; children: InlineNode[] }
	| {
			type: "color";
			key: BlockColorKey;
			color: BlockColor;
			children: InlineNode[];
	  }
	| { type: "mention"; name: string; userId: string }
	| { type: "page-mention"; pageId: string }
	| { type: "database-mention"; databaseId: string };

const MAX_DEPTH = 10;
const ESCAPABLE = "\\*~`[]()_:";
const LINK = /^\[([^\]]+)]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/i;
const LINK_TARGET = /^]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/i;
const MENTION = /^@\[((?:(?!@\[)[^\]\n]){1,100})\]\(user:([0-9a-f-]{36})\)/i;
const PAGE_MENTION = /^@\[(?:(?!@\[)[^\]\n]){1,100}\]\(page:([0-9a-f-]{36})\)/i;
const DATABASE_MENTION = /^@\[(?:(?!@\[)[^\]\n]){1,100}\]\(database:([0-9a-f-]{36})\)/i;
const AUTOLINK = /^(?:https?:\/\/|mailto:)[^\s<>]+[^\s<>.,;:!?)\]'"\\]/i;
const ESCAPED = /\\([\\*~`[\]()_])/g;
const CLOSING_TOKEN =
	/\\[\\*~`[\]()_]|`[^`]+`|]\((?:https?:\/\/|mailto:)[^\s)]+\)|\*+|~~/gi;

const WRAPPERS = [
	{ marker: "**", type: "bold" },
	{ marker: "~~", type: "strike" },
	{ marker: "*", type: "italic" },
] as const;

/**
 * Markdown-style inline marks stored in a block's plain text:
 * **bold**, *italic*, ~~strike~~, `code`, [label](https://…) and bare URLs.
 * Unclosed markers stay literal text.
 */
export function parseInlineMarks(text: string, depth = 0): InlineNode[] {
	if (depth > MAX_DEPTH) return [{ type: "text", text }];

	const nodes: InlineNode[] = [];
	const { colors, plain } = scanBrackets(text);
	let buffer = "";
	let index = 0;

	const flush = () => {
		if (buffer) nodes.push({ type: "text", text: buffer });
		buffer = "";
	};

	const parseContent = (from: number, to: number) =>
		parseInlineMarks(text.slice(from, to), depth + 1);

	while (index < text.length) {
		const rest = text.slice(index);
		const char = text[index];
		const next = text[index + 1];

		if (char === "\\" && next && ESCAPABLE.includes(next)) {
			buffer += next;
			index += 2;
			continue;
		}

		if (char === "`") {
			const close = text.indexOf("`", index + 1);
			if (close > index + 1) {
				flush();
				nodes.push({ type: "code", text: text.slice(index + 1, close) });
				index = close + 1;
				continue;
			}
		}

		const wrapper = WRAPPERS.find(({ marker }) => rest.startsWith(marker));
		if (wrapper) {
			const close = findClosing(text, wrapper.marker, index + wrapper.marker.length);
			if (close !== -1) {
				flush();
				nodes.push({
					type: wrapper.type,
					children: parseContent(index + wrapper.marker.length, close),
				});
				index = close + wrapper.marker.length;
				continue;
			}
		}

		if (char === "@") {
			const mention = MENTION.exec(rest);
			if (mention) {
				flush();
				nodes.push({ type: "mention", name: mention[1], userId: mention[2] });
				index += mention[0].length;
				continue;
			}

			const pageMention = PAGE_MENTION.exec(rest);
			if (pageMention) {
				flush();
				nodes.push({ type: "page-mention", pageId: pageMention[1].toLowerCase() });
				index += pageMention[0].length;
				continue;
			}

			const databaseMention = DATABASE_MENTION.exec(rest);
			if (databaseMention) {
				flush();
				nodes.push({
					type: "database-mention",
					databaseId: databaseMention[1].toLowerCase(),
				});
				index += databaseMention[0].length;
				continue;
			}
		}

		if (char === "[") {
			const mark = colors.find(({ start }) => start === index);
			if (mark) {
				flush();
				nodes.push({
					type: "color",
					key: mark.key,
					color: mark.color,
					children: parseContent(index + 1, mark.contentEnd),
				});
				index = mark.end;
				continue;
			}

			const link = matchBalancedLink(text, index, plain) ?? LINK.exec(rest);
			if (link) {
				flush();
				nodes.push({
					type: "link",
					href: link[2],
					children: parseContent(index + 1, index + 1 + link[1].length),
				});
				index += link[0].length;
				continue;
			}
		}

		const previous = text[index - 1];
		if (!previous || /\s|\(/.test(previous)) {
			const url = matchUrlBeforeColor(rest, index, colors);
			if (url) {
				flush();
				const href = url[0].replace(ESCAPED, "$1");
				nodes.push({
					type: "link",
					href,
					children: [{ type: "text", text: href }],
				});
				index += url[0].length;
				continue;
			}
		}

		buffer += char;
		index += 1;
	}

	flush();
	return nodes;
}

function matchBalancedLink(
	text: string,
	index: number,
	plain: BracketPair[],
): string[] | null {
	const close = plain.find(({ open }) => open === index)?.close;
	if (!close || close === index + 1) return null;

	const target = LINK_TARGET.exec(text.slice(close));
	return target
		? [
				text.slice(index, close + target[0].length),
				text.slice(index + 1, close),
				target[1],
			]
		: null;
}

function matchUrlBeforeColor(
	rest: string,
	index: number,
	colors: InlineColorMark[],
): RegExpExecArray | null {
	const url = AUTOLINK.exec(rest);
	if (!url) return null;

	const colorStart = colors.reduce(
		(first, { start }) => (start > index && start < first ? start : first),
		index + url[0].length,
	);
	return colorStart < index + url[0].length
		? AUTOLINK.exec(rest.slice(0, colorStart - index))
		: url;
}

function findClosing(text: string, marker: string, from: number): number {
	const isStar = marker !== "~~";
	const nestedSize = 3 - marker.length;
	let nestedStarsOpen = false;

	for (const { 0: token, index } of text.slice(from).matchAll(CLOSING_TOKEN)) {
		if (isStar ? !token.startsWith("*") : token !== "~~") continue;
		if (isStar && token.length === nestedSize) {
			nestedStarsOpen = !nestedStarsOpen;
			continue;
		}
		if (index === 0) continue;
		return from + index + (nestedStarsOpen && token.length > 2 ? nestedSize : 0);
	}

	return -1;
}

export const hasInlineMarks = (text: string) =>
	parseInlineMarks(text).some((node) => node.type !== "text");
