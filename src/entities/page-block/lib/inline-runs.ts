import type { BlockColor, BlockColorKey } from "./block-colors";
import { INLINE_COLOR_PREFIX } from "./inline-colors";
import { type InlineNode, parseInlineMarks } from "./parse-inline-marks";

export type InlineMark = "bold" | "italic" | "strike" | "code";

export interface InlineStyle
	extends Partial<Record<InlineMark, true>>,
		Partial<Record<BlockColorKey, BlockColor>> {
	link?: string;
	mention?: string;
}

export interface InlineRun {
	text: string;
	style: InlineStyle;
}

export type MentionNames = Record<string, string | undefined>;

const NESTING = [
	"link",
	"background_color",
	"text_color",
	"bold",
	"italic",
	"strike",
	"code",
] as const satisfies (keyof InlineStyle)[];

const MARKERS: Record<InlineMark, string> = {
	bold: "**",
	italic: "*",
	strike: "~~",
	code: "`",
};

const UNKNOWN_MENTION = "…";
const URL_SCHEME = /(https?|mailto):/gi;

export const isStyled = ({ style }: InlineRun) =>
	Object.values(style).some(Boolean);

export const getRunsText = (runs: InlineRun[]) =>
	runs.map(({ text }) => text).join("");

export const toUnformattedText = (source: string) =>
	decodeInline(source)
		.map(({ text, style }) => style.mention ?? text)
		.join("");

const hasSameStyle = (a: InlineStyle, b: InlineStyle) =>
	a.mention === b.mention && NESTING.every((key) => a[key] === b[key]);

function normalizeRuns(runs: InlineRun[]): InlineRun[] {
	const result: InlineRun[] = [];

	const push = (text: string, style: InlineStyle) => {
		const previous = result.at(-1);
		if (!text) return;
		if (previous && !style.mention && hasSameStyle(previous.style, style)) {
			result[result.length - 1] = { text: previous.text + text, style };
		} else {
			result.push({ text, style });
		}
	};

	for (const { text, style } of runs) {
		if (style.mention) {
			push(text, { ...style, code: undefined, link: undefined });
		} else if (style.code && text.includes("`")) {
			for (const part of text.split(/(`+)/)) {
				push(part, part.startsWith("`") ? { ...style, code: undefined } : style);
			}
		} else {
			push(text, style);
		}
	}

	return result;
}

export function decodeInline(
	source: string,
	names: MentionNames = {},
): InlineRun[] {
	const runs: InlineRun[] = [];
	const nameOf = (id: string) => `@${names[id] ?? UNKNOWN_MENTION}`;

	const walk = (nodes: InlineNode[], style: InlineStyle) => {
		for (const node of nodes) {
			switch (node.type) {
				case "text":
					runs.push({ text: node.text, style });
					break;
				case "code":
					runs.push({ text: node.text, style: { ...style, code: true } });
					break;
				case "mention":
					runs.push({
						text: `@${node.name}`,
						style: { ...style, mention: `@[${node.name}](user:${node.userId})` },
					});
					break;
				case "page-mention":
					runs.push({
						text: nameOf(node.pageId),
						style: { ...style, mention: `@[page](page:${node.pageId})` },
					});
					break;
				case "database-mention":
					runs.push({
						text: nameOf(node.databaseId),
						style: {
							...style,
							mention: `@[database](database:${node.databaseId})`,
						},
					});
					break;
				case "color":
					walk(node.children, { ...style, [node.key]: node.color });
					break;
				case "link": {
					const [label] = node.children;
					const isBareUrl =
						node.children.length === 1 &&
						label.type === "text" &&
						label.text === node.href;
					walk(node.children, isBareUrl ? style : { ...style, link: node.href });
					break;
				}
				default:
					walk(node.children, { ...style, [node.type]: true });
			}
		}
	};

	walk(parseInlineMarks(source), {});
	return normalizeRuns(runs);
}

function wrap(
	key: (typeof NESTING)[number],
	value: string | true,
	content: string,
): string {
	if (key === "link") return `[${content}](${value})`;
	if (key === "text_color" || key === "background_color") {
		return `[${content}](${INLINE_COLOR_PREFIX[key]}:${value})`;
	}
	return MARKERS[key] + content + MARKERS[key];
}

function escapeText(text: string, splitUrls: boolean): string {
	const escaped = text.replace(/[\\*~`[\]]/g, "\\$&");
	return splitUrls
		? escaped.replace(/[^\s<>]*$/, (tail) => tail.replace(URL_SCHEME, "$1\\:"))
		: escaped;
}

function writeRuns(
	runs: InlineRun[],
	escape: (text: string) => string,
	level = 0,
): string {
	const key = NESTING[level];
	if (!key) {
		return runs
			.map(({ text, style }) => {
				if (style.mention) return style.mention;
				return style.code ? text : escape(text);
			})
			.join("");
	}

	let result = "";
	let from = 0;
	while (from < runs.length) {
		const value = runs[from].style[key];
		let to = from + 1;
		while (to < runs.length && runs[to].style[key] === value) to += 1;
		const content = writeRuns(runs.slice(from, to), escape, level + 1);
		result += value ? wrap(key, value, content) : content;
		from = to;
	}
	return result;
}

const toHref = (url: string) =>
	url.replace(
		/[\s()[\]*~`\\]/g,
		(char) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
	);

const readsBackAs = (source: string, runs: InlineRun[]) => {
	const read = decodeInline(source);
	return (
		read.length === runs.length &&
		read.every(
			(run, index) =>
				hasSameStyle(run.style, runs[index].style) &&
				(run.style.mention || run.text === runs[index].text),
		)
	);
};

export function encodeInline(input: InlineRun[]): string {
	const runs = normalizeRuns(input);
	const plain = writeRuns(runs, (text) => text);
	if (readsBackAs(plain, runs)) return plain;

	const escaped = writeRuns(runs, (text) => escapeText(text, false));
	return readsBackAs(escaped, runs)
		? escaped
		: writeRuns(runs, (text) => escapeText(text, true));
}

export function sliceRuns(
	runs: InlineRun[],
	from: number,
	to = Infinity,
): InlineRun[] {
	const result: InlineRun[] = [];
	let start = 0;

	for (const { text, style } of runs) {
		const part = text.slice(Math.max(0, from - start), Math.max(0, to - start));
		start += text.length;
		if (!part) continue;
		result.push({
			text: part,
			style: part === text ? style : { ...style, mention: undefined },
		});
	}
	return result;
}

export function replaceRuns(
	runs: InlineRun[],
	from: number,
	to: number,
	inserted: InlineRun[],
): InlineRun[] {
	return normalizeRuns([
		...sliceRuns(runs, 0, from),
		...inserted,
		...sliceRuns(runs, to),
	]);
}

function widenToMentions(
	runs: InlineRun[],
	from: number,
	to: number,
): [number, number] {
	let [first, last] = [from, to];
	let start = 0;

	for (const { text, style } of runs) {
		const end = start + text.length;
		if (style.mention && start < to && end > from) {
			first = Math.min(first, start);
			last = Math.max(last, end);
		}
		start = end;
	}
	return [first, last];
}

export function setStyle(
	runs: InlineRun[],
	from: number,
	to: number,
	patch: InlineStyle,
): InlineRun[] {
	const [first, last] = widenToMentions(runs, from, to);
	return replaceRuns(
		runs,
		first,
		last,
		sliceRuns(runs, first, last).map(({ text, style }) => ({
			text,
			style: { ...style, ...patch },
		})),
	);
}

export function getSharedStyle(
	runs: InlineRun[],
	from: number,
	to: number,
): InlineStyle {
	const selected = sliceRuns(runs, ...widenToMentions(runs, from, to));
	const shared: Record<string, unknown> = {};

	for (const key of NESTING) {
		const holders = selected.filter(
			({ text, style }) =>
				!(key === "link" && style.mention) &&
				!(key === "code" && (style.mention || /^`+$/.test(text))),
		);
		const value = holders[0]?.style[key];
		if (value && holders.every(({ style }) => style[key] === value)) {
			shared[key] = value;
		}
	}
	return shared;
}

const getStyleAt = (runs: InlineRun[], at: number): InlineStyle | undefined =>
	at < 0 ? undefined : sliceRuns(runs, at, at + 1)[0]?.style;

export function getTypingStyle(
	runs: InlineRun[],
	from: number,
	to = from,
): InlineStyle {
	if (to > from) return { ...getStyleAt(runs, from), mention: undefined };

	const left = getStyleAt(runs, from - 1);
	const right = getStyleAt(runs, from);
	return {
		...(left ?? right),
		mention: undefined,
		link: left?.link === right?.link ? left?.link : undefined,
	};
}

export function getLinkRange(
	runs: InlineRun[],
	from: number,
	to: number,
): { start: number; end: number; href: string } | null {
	const links: { start: number; end: number; href: string }[] = [];
	let start = 0;

	for (const { text, style } of runs) {
		const end = start + text.length;
		const previous = links.at(-1);
		if (style.link && previous?.end === start && previous.href === style.link) {
			previous.end = end;
		} else if (style.link) {
			links.push({ start, end, href: style.link });
		}
		start = end;
	}
	return links.find((link) => from >= link.start && to <= link.end) ?? null;
}

export function normalizeLinkHref(input: string): string | null {
	const typed = input.trim();
	if (!typed) return null;

	const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/:]+:\d/.test(typed);
	const href = toHref(hasScheme ? typed : `https://${typed}`);
	if (!URL.canParse(href)) return null;

	const { protocol, hostname, pathname } = new URL(href);
	if (protocol === "mailto:") return pathname.includes("@") ? href : null;
	const isWeb = protocol === "http:" || protocol === "https:";
	const isHost = hostname === "localhost" || /[.:]/.test(hostname);
	return isWeb && isHost && /^https?:\/\//i.test(href) ? href : null;
}

const TYPED_MARKS: { pattern: RegExp; size: number; style: InlineStyle }[] = [
	{
		pattern: /(?<![\p{L}\p{N}*])\*{3}(?![\s*])[^*\n]*(?<!\s)\*{3}$/u,
		size: 3,
		style: { bold: true, italic: true },
	},
	{
		pattern: /(?<![\p{L}\p{N}*])\*\*(?![\s*])[^*\n]*(?<!\s)\*\*$/u,
		size: 2,
		style: { bold: true },
	},
	{
		pattern: /(?<![\p{L}\p{N}*])\*(?![\s*])[^*\n]*(?<!\s)\*$/u,
		size: 1,
		style: { italic: true },
	},
	{
		pattern: /(?<![\p{L}\p{N}~])~~(?![\s~])[^~\n]*(?<!\s)~~$/u,
		size: 2,
		style: { strike: true },
	},
	{ pattern: /(?<!`)`[^`\n]+`$/, size: 1, style: { code: true } },
];

const TYPED_LINK = /\[([^[\]\n]+)]\(((?:https?:\/\/|mailto:)[^\s)]+)\)$/i;

export function formatTypedMark(
	runs: InlineRun[],
	caret: number,
): { runs: InlineRun[]; caret: number } | null {
	if (getStyleAt(runs, caret - 1)?.code) return null;
	const typed = getRunsText(runs).slice(0, caret);

	const format = (
		start: number,
		opening: number,
		closing: number,
		style: InlineStyle,
	) => {
		if (getStyleAt(runs, start)?.code) return null;
		const content = sliceRuns(runs, start + opening, caret - closing);
		const end = start + getRunsText(content).length;
		const formatted = replaceRuns(runs, start, caret, content);
		return { runs: setStyle(formatted, start, end, style), caret: end };
	};

	const link = TYPED_LINK.exec(typed);
	if (link) {
		return format(link.index, 1, link[2].length + 3, { link: toHref(link[2]) });
	}

	for (const { pattern, size, style } of TYPED_MARKS) {
		const match = pattern.exec(typed);
		if (match) return format(match.index, size, size, style);
	}
	return null;
}

export function diffTyping(
	before: string,
	after: string,
	caret: number,
): { from: number; to: number; inserted: string } {
	let tail = after.length - caret;
	if (tail > before.length || !before.endsWith(after.slice(caret))) {
		tail = 0;
		const longest = Math.min(before.length, after.length);
		while (tail < longest && before.at(-1 - tail) === after.at(-1 - tail)) {
			tail += 1;
		}
	}

	let to = before.length - tail;
	let end = after.length - tail;
	let from = 0;
	while (from < Math.min(to, end) && before[from] === after[from]) from += 1;
	while (Math.min(to, end) > from && before[to - 1] === after[end - 1]) {
		to -= 1;
		end -= 1;
	}
	return { from, to, inserted: after.slice(from, end) };
}

export function decodePastedText(text: string): InlineRun[] {
	return decodeInline(
		text.replace(/(?<=^|\s)(?:\*+|~~)(?=\s|$)/g, (marker) =>
			marker.replace(/./g, "\\$&"),
		),
	);
}

/** Notion's shortcuts: Ctrl/⌘ + B, I, E (code), K (link), Shift+S (strike). */
export function getShortcutMark(event: {
	key: string;
	ctrlKey: boolean;
	metaKey: boolean;
	shiftKey: boolean;
	altKey: boolean;
}): InlineMark | "link" | null {
	if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;

	const key = event.key.toLowerCase();
	if (event.shiftKey) return key === "s" ? "strike" : null;

	switch (key) {
		case "b":
			return "bold";
		case "i":
			return "italic";
		case "e":
			return "code";
		case "k":
			return "link";
		default:
			return null;
	}
}
