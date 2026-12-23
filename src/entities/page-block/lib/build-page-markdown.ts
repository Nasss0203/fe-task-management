import { PageBlockType } from "../model/page-block.types";
import { getCalloutIcon } from "../ui/read-only-block-content";
import type { PageBlockNode } from "./build-page-block-tree";
import { stripInlineColors } from "./inline-colors";

export interface PageMarkdownOptions {
	pageUrl: (pageId: string) => string;
	pageTitle?: (pageId: string) => string | undefined;
	databaseName: (databaseId: string) => string | undefined;
}

const USER_MENTION = /@\[([^\]\n]{1,100})\]\(user:[0-9a-f-]{36}\)/gi;
const PAGE_MENTION = /@\[([^\]\n]{1,100})\]\(page:([0-9a-f-]{36})\)/gi;
const DATABASE_MENTION = /@\[[^\]\n]{1,100}\]\(database:([0-9a-f-]{36})\)/gi;
const BLOCK_MARKER = /^(#{1,6}\s|[-+*]\s|>|\d+[.)]\s|-{3,}\s*$|```)/;
const INVALID_FILE_NAME_CHARS = /[/\\:*?"<>|]/g;
const LIST_TYPES = new Set<PageBlockType>([
	PageBlockType.BULLETED_LIST,
	PageBlockType.NUMBERED_LIST,
	PageBlockType.TODO,
	PageBlockType.TOGGLE,
]);
const LINK_TYPES = new Set<PageBlockType>([
	PageBlockType.BOOKMARK,
	PageBlockType.EMBED,
	PageBlockType.FIGMA,
	PageBlockType.GITHUB_GIST,
	PageBlockType.GOOGLE_MAPS,
	PageBlockType.TWEET,
]);
const SKIPPED_WHEN_EMPTY = new Set<PageBlockType>([
	PageBlockType.TEXT,
	PageBlockType.HEADER,
	PageBlockType.QUOTE,
	PageBlockType.CALLOUT,
	...LIST_TYPES,
]);
const CONTAINER_TYPES = new Set<PageBlockType>([
	PageBlockType.COLUMN_LIST,
	PageBlockType.COLUMN,
	PageBlockType.SECTION,
]);

function readString(block: PageBlockNode, key: string): string {
	const value = block.content?.[key];
	return typeof value === "string" ? value : "";
}

function convertInline(text: string, options: PageMarkdownOptions): string {
	return stripInlineColors(text)
		.replace(USER_MENTION, (_, name: string) => `@${name}`)
		.replace(
			PAGE_MENTION,
			(_, label: string, pageId: string) =>
				`[${options.pageTitle?.(pageId.toLowerCase()) ?? label}](${options.pageUrl(pageId)})`,
		)
		.replace(
			DATABASE_MENTION,
			(_, databaseId: string) =>
				`@${options.databaseName(databaseId.toLowerCase()) ?? "Database"}`,
		);
}

function escapeBlockMarker(line: string): string {
	return BLOCK_MARKER.test(line) ? `\\${line}` : line;
}

function paragraph(text: string, options: PageMarkdownOptions): string[] {
	const lines = convertInline(text, options).split("\n").map(escapeBlockMarker);
	return lines.map((line, index) => (index < lines.length - 1 ? `${line}  ` : line));
}

function codeFence(code: string, language: string): string[] {
	const longestRun = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length));
	const fence = "`".repeat(Math.max(3, longestRun + 1));
	return [`${fence}${language}`, ...code.split("\n"), fence];
}

function tableCell(text: string, options: PageMarkdownOptions): string {
	return convertInline(text, options).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

function table(block: PageBlockNode, options: PageMarkdownOptions): string[] {
	const rows = Array.isArray(block.content?.rows) ? block.content.rows : [];
	const cells = rows.map((row) => {
		const rowCells = (row as { cells?: unknown }).cells;
		return Array.isArray(rowCells)
			? rowCells.map((cell) => tableCell(String((cell as { text?: unknown }).text ?? ""), options))
			: [];
	});
	const columnCount = Math.max(0, ...cells.map((row) => row.length));
	if (columnCount === 0) return [];

	const pad = (row: string[]) => [...row, ...Array<string>(columnCount - row.length).fill("")];
	const line = (row: string[]) => `| ${pad(row).join(" | ")} |`;
	const hasHeaderRow = block.content?.hasHeaderRow === true;
	const header = hasHeaderRow ? cells[0] : [];
	const body = hasHeaderRow ? cells.slice(1) : cells;

	return [line(header), `|${" --- |".repeat(columnCount)}`, ...body.map(line)];
}

function media(block: PageBlockNode, label: string, options: PageMarkdownOptions): string[] {
	const url = readString(block, "url");
	const caption = convertInline(readString(block, "caption"), options);

	if (url && !readString(block, "attachmentId")) {
		return block.type === PageBlockType.IMAGE
			? [`![${caption}](${url})`]
			: [`[${caption || url}](${url})`];
	}

	const name = readString(block, "fileName") || caption;
	return name || readString(block, "attachmentId") ? [`[${label}: ${name || "đã upload"}]`] : [];
}

function listMarker(block: PageBlockNode): string {
	if (block.type === PageBlockType.NUMBERED_LIST) return `${block.list_number ?? 1}. `;
	if (block.type === PageBlockType.TODO) {
		return block.content?.checked === true ? "- [x] " : "- [ ] ";
	}
	return "- ";
}

function indentLines(lines: string[], indent: string): string[] {
	return lines.map((line) => (line ? `${indent}${line}` : line));
}

function renderListItem(block: PageBlockNode, options: PageMarkdownOptions): string[] {
	const marker = listMarker(block);
	const indent = " ".repeat(marker.length);
	const [first = "", ...rest] = paragraph(readString(block, "text"), options);
	const children = renderBlocks(block.children, options);

	return [
		`${marker}${first}`,
		...indentLines(rest, indent),
		...(children.length > 0 ? ["", ...indentLines(children, indent)] : []),
	];
}

function renderBlock(block: PageBlockNode, options: PageMarkdownOptions): string[] {
	const text = readString(block, "text");

	if (SKIPPED_WHEN_EMPTY.has(block.type) && !text.trim() && block.children.length === 0) {
		return [];
	}

	switch (block.type) {
		case PageBlockType.TEXT:
			return paragraph(text, options);

		case PageBlockType.HEADER: {
			const level = block.style_config?.level === 2 ? 2 : block.style_config?.level === 3 ? 3 : 1;
			return [`${"#".repeat(level + 1)} ${convertInline(text, options).replace(/\n/g, " ")}`];
		}

		case PageBlockType.QUOTE:
			return paragraph(text, options).map((line) => `> ${line}`);

		case PageBlockType.CALLOUT:
			return [
				...paragraph(`${getCalloutIcon(block)} ${text}`, options).map((line) => `> ${line}`),
				...renderBlocks(block.children, options).map((line) => (line ? `> ${line}` : ">")),
			];

		case PageBlockType.DIVIDER:
			return ["---"];

		case PageBlockType.CODE:
			return codeFence(text, readString(block, "language"));

		case PageBlockType.MERMAID:
			return codeFence(text, "mermaid");

		case PageBlockType.TABLE_SIMPLE:
			return table(block, options);

		case PageBlockType.IMAGE:
			return media(block, "Ảnh", options);

		case PageBlockType.VIDEO:
			return media(block, "Video", options);

		case PageBlockType.AUDIO:
			return media(block, "Âm thanh", options);

		case PageBlockType.FILE:
			return media(block, "File", options);

		case PageBlockType.DATABASE_VIEW: {
			const databaseId = block.data_config?.database_id;
			const name =
				(typeof databaseId === "string" && options.databaseName(databaseId)) || "Database";
			return [`**${name}** (database: xuất riêng bằng Export CSV)`];
		}

		default:
			if (LIST_TYPES.has(block.type)) return renderListItem(block, options);
			if (LINK_TYPES.has(block.type)) {
				const url = readString(block, "url");
				return url ? [`[${url}](${url})`] : [];
			}
			if (CONTAINER_TYPES.has(block.type)) return renderBlocks(block.children, options);
			return [];
	}
}

function renderBlocks(blocks: PageBlockNode[], options: PageMarkdownOptions): string[] {
	const lines: string[] = [];
	let previous: PageBlockNode | null = null;

	for (const block of blocks) {
		const rendered = renderBlock(block, options);
		if (rendered.length === 0) continue;

		const continuesList =
			previous !== null && LIST_TYPES.has(previous.type) && LIST_TYPES.has(block.type);
		if (lines.length > 0 && !continuesList) lines.push("");

		lines.push(...rendered);
		previous = block;
	}

	return lines;
}

export function buildPageMarkdown(
	title: string,
	blocks: PageBlockNode[],
	options: PageMarkdownOptions,
): string {
	const body = renderBlocks(blocks, options);
	const heading = `# ${title.trim() || "Untitled"}`;
	return `${[heading, ...(body.length > 0 ? ["", ...body] : [])].join("\n")}\n`;
}

export function getMarkdownFileName(title: string): string {
	const base = title.replace(INVALID_FILE_NAME_CHARS, "").trim();
	return `${base || "Untitled"}.md`;
}
