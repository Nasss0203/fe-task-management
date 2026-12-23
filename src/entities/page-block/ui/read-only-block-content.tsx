import { useTranslations } from "next-intl";
import type { TocHeading } from "@/entities/page-block/lib/assign-toc-headings";
import {
	type BlockColor,
	type BlockColorKey,
	getBlockColor,
} from "@/entities/page-block/lib/block-colors";
import {
	type InlineNode,
	parseInlineMarks,
} from "@/entities/page-block/lib/parse-inline-marks";
import { isHttpAudioUrl } from "@/entities/page-block/lib/audio-url";
import { type EmbedLayout, getEmbedLayout } from "@/entities/page-block/lib/embed-layout";
import {
	EMBED_PROVIDER_LABELS,
	resolveEmbed,
	type ResolvedEmbed,
} from "@/entities/page-block/lib/resolve-embed";
import type { PageMentionTitles } from "@/entities/page/model/page.types";
import { cn } from "@/shared/lib/utils";
import { canInteract, InteractionMode } from "@/shared/model/interaction-mode";
import { MermaidDiagram } from "@/shared/ui/mermaid-diagram";
import { NativeCheckbox } from "@/shared/ui/native-checkbox";
import { BookmarkIcon, ExternalLinkIcon, ImageIcon, MusicIcon, VideoIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { ImageWithFallback } from "./image-with-fallback";
import { DatabaseMentionChip, PageMentionChip } from "./page-mention-chip";
import { AttachedAudio, AttachedFileCard, AttachedVideo } from "./read-only-attachment-media";

interface BlockContentProps {
	block: { content: unknown; style_config: Record<string, unknown> | null };
}

interface SimpleTableCell {
	id?: string;
	text?: string;
}

interface SimpleTableRow {
	id?: string;
	cells?: SimpleTableCell[];
}

interface TodoBlockContentProps extends BlockContentProps {
	mode?: InteractionMode;
	onCheckedChange?: (checked: boolean) => void;
}

export function getContent(
	block: BlockContentProps["block"],
): Record<string, unknown> {
	if (
		block.content &&
		typeof block.content === "object" &&
		!Array.isArray(block.content)
	) {
		return block.content as Record<string, unknown>;
	}

	return {};
}

export function getString(
	content: Record<string, unknown>,
	key: string,
): string {
	return typeof content[key] === "string" ? content[key] : "";
}

function getBoolean(content: Record<string, unknown>, key: string): boolean {
	return typeof content[key] === "boolean" ? content[key] : false;
}

function getNumber(content: Record<string, unknown>, key: string): number {
	return typeof content[key] === "number" ? content[key] : 0;
}

function formatFileSize(size: number): string {
	if (size <= 0) return "";
	if (size < 1024) return `${size} B`;
	if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
	if (size < 1024 * 1024 * 1024) {
		return `${(size / (1024 * 1024)).toFixed(1)} MB`;
	}

	return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function getHostname(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function getYoutubeEmbedUrl(url: string): string | null {
	try {
		const parsedUrl = new URL(url);

		if (parsedUrl.hostname === "youtu.be") {
			const videoId = parsedUrl.pathname.split("/").filter(Boolean)[0];
			return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
		}

		if (
			parsedUrl.hostname === "youtube.com" ||
			parsedUrl.hostname === "www.youtube.com"
		) {
			if (parsedUrl.pathname === "/watch") {
				const videoId = parsedUrl.searchParams.get("v");
				return videoId
					? `https://www.youtube.com/embed/${videoId}`
					: null;
			}

			if (parsedUrl.pathname.startsWith("/embed/")) return url;

			if (parsedUrl.pathname.startsWith("/shorts/")) {
				const videoId = parsedUrl.pathname
					.split("/")
					.filter(Boolean)[1];
				return videoId
					? `https://www.youtube.com/embed/${videoId}`
					: null;
			}
		}
	} catch {
		return null;
	}

	return null;
}

function isDirectVideoUrl(url: string): boolean {
	try {
		const pathname = new URL(url).pathname.toLowerCase();
		return [".mp4", ".webm", ".ogg"].some((extension) =>
			pathname.endsWith(extension),
		);
	} catch {
		return false;
	}
}

export function EmptyValue({ children }: { children: string }) {
	return (
		<span
			className='text-muted-foreground/50'
			aria-hidden='true'
			data-empty-placeholder=''
		>
			{children}
		</span>
	);
}

export function ReadOnlyTextBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");

	return (
		<p className='min-h-6 whitespace-pre-wrap text-[15px] leading-6 text-secondary-foreground dark:text-foreground'>
			{text ? (
				<ReadOnlyRichText text={text} />
			) : (
				<EmptyValue>{t("emptyText")}</EmptyValue>
			)}
		</p>
	);
}

export function ReadOnlyHeadingBlock({
	block,
	anchorId,
}: BlockContentProps & { anchorId?: string }) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");
	const styleConfig = block.style_config ?? {};
	const level = styleConfig.level;

	if (level === 2 || level === "2") {
		return (
			<h2 id={anchorId} className='min-h-8 whitespace-pre-wrap text-[23px] font-semibold leading-8'>
				{text ? (
					<ReadOnlyRichText text={text} />
				) : (
					<EmptyValue>{t("heading2")}</EmptyValue>
				)}
			</h2>
		);
	}

	if (level === 3 || level === "3") {
		return (
			<h3 id={anchorId} className='min-h-7 whitespace-pre-wrap text-[19px] font-semibold leading-7'>
				{text ? (
					<ReadOnlyRichText text={text} />
				) : (
					<EmptyValue>{t("heading3")}</EmptyValue>
				)}
			</h3>
		);
	}

	return (
		<h1 id={anchorId} className='min-h-[38px] whitespace-pre-wrap text-[30px] font-bold leading-[38px]'>
			{text ? (
				<ReadOnlyRichText text={text} />
			) : (
				<EmptyValue>{t("heading1")}</EmptyValue>
			)}
		</h1>
	);
}

export function ReadOnlyTodoBlock({
	block,
	mode = "readonly",
	onCheckedChange,
}: TodoBlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const text = getString(content, "text");
	const checked = getBoolean(content, "checked");

	const interactive = canInteract(mode) && Boolean(onCheckedChange);

	return (
		<div className='flex min-h-6 w-full items-start gap-2.5'>
			<NativeCheckbox
				checked={checked}
				readOnly={!interactive}
				onChange={
					interactive
						? (event) => onCheckedChange?.(event.target.checked)
						: undefined
				}
				aria-label={text || t("todo")}
				className={`mt-1 shrink-0 ${
					interactive ? "cursor-pointer" : ""
				}`}
			/>

			<p
				className={`whitespace-pre-wrap text-[15px] leading-6 ${
					checked ? "text-faint line-through" : "text-secondary-foreground dark:text-foreground"
				}`}
			>
				{text ? (
					<ReadOnlyRichText text={text} />
				) : (
					<EmptyValue>{t("todo")}</EmptyValue>
				)}
			</p>
		</div>
	);
}

export function ReadOnlyQuoteBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");

	return (
		<blockquote className='min-h-[26px] border-l-[3px] border-foreground pl-3.5 text-base leading-[26px] text-secondary-foreground'>
			{text ? (
				<ReadOnlyRichText text={text} />
			) : (
				<EmptyValue>{t("quote")}</EmptyValue>
			)}
		</blockquote>
	);
}

export function ReadOnlyCodeBlock({ block }: BlockContentProps) {
	const content = getContent(block);
	const text = getString(content, "text");
	const language = getString(content, "language") || "plaintext";

	return (
		<div className='w-full overflow-hidden rounded-lg border border-border bg-[#f6f6f5] dark:bg-[#232220]'>
			<div className='flex items-center border-b border-border px-3 py-2 text-xs leading-4 text-muted-foreground'>
				{language}
			</div>
			<pre className='min-h-10 overflow-x-auto whitespace-pre-wrap px-3.5 py-3 font-mono text-[13px] leading-[21px]'>
				<code>{text}</code>
			</pre>
		</div>
	);
}

export function ReadOnlySimpleTableBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const rows = Array.isArray(content.rows)
		? (content.rows as SimpleTableRow[])
		: [];
	const hasHeaderRow = getBoolean(content, "hasHeaderRow");
	const hasHeaderColumn = getBoolean(content, "hasHeaderColumn");

	if (rows.length === 0) {
		return (
			<div
				className='min-h-10 rounded-md border border-border p-3 text-sm text-muted-foreground'
				data-empty-placeholder=''
			>
				{t("emptyTable")}
			</div>
		);
	}

	return (
		<div className='w-full overflow-x-auto rounded-lg border border-border'>
			<table className='w-full border-collapse'>
				<tbody>
					{rows.map((row, rowIndex) => {
						const cells = Array.isArray(row.cells) ? row.cells : [];

						return (
							<tr key={row.id ?? rowIndex} className='[&:last-child>td]:border-b-0'>
								{cells.map((cell, columnIndex) => {
									const isHeader =
										(hasHeaderRow && rowIndex === 0) ||
										(hasHeaderColumn && columnIndex === 0);

									return (
										<td
											key={cell.id ?? columnIndex}
											className={`${hasHeaderRow && rowIndex === 0 ? "h-[34px]" : "h-[38px]"} min-w-[160px] border-b border-r border-border px-3 text-[13.5px] leading-5 text-foreground last:border-r-0 ${
												isHeader
													? "bg-[#fbfbfa] font-medium dark:bg-muted/40"
													: ""
											}`}
										>
											{typeof cell.text === "string"
												? cell.text
												: ""}
										</td>
									);
								})}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

export function ReadOnlyImageBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const caption = getString(content, "caption");

	if (!url) {
		return (
			<div
				className='flex min-h-14 items-center gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground'
				data-empty-placeholder=''
			>
				<ImageIcon className='size-4' />
				{t("noImage")}
			</div>
		);
	}

	return (
		<figure className='w-full'>
			{/* External and uploaded block URLs can use arbitrary hosts. */}
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src={url}
				alt={caption}
				loading='lazy'
				decoding='async'
				className='mx-auto block max-h-[520px] max-w-full rounded-md object-contain'
			/>
			{caption && (
				<figcaption className='mt-1 text-center text-xs text-muted-foreground'>
					{caption}
				</figcaption>
			)}
		</figure>
	);
}

export function ReadOnlyFileBlock({ block }: BlockContentProps) {
	const content = getContent(block);
	const fileName = getString(content, "fileName");

	return (
		<AttachedFileCard
			attachmentId={getString(content, "attachmentId")}
			fileName={fileName}
			size={formatFileSize(getNumber(content, "size"))}
			isPdf={
				getString(content, "mimeType") === "application/pdf" ||
				fileName.toLowerCase().endsWith(".pdf")
			}
		/>
	);
}

export function ReadOnlyAudioBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const fileName = getString(content, "fileName");
	const attachmentId = getString(content, "attachmentId");
	const caption = getString(content, "caption");
	const placeholder = (label: string, empty?: boolean) => (
		<div
			className='flex min-h-14 items-center gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground'
			data-empty-placeholder={empty ? "" : undefined}
		>
			<MusicIcon className='size-4' />
			{label}
		</div>
	);

	return (
		<figure className='w-full'>
			{attachmentId ? (
				<AttachedAudio
					attachmentId={attachmentId}
					fallback={placeholder(fileName || t("attachedAudio"))}
				/>
			) : url && isHttpAudioUrl(url) ? (
				<audio src={url} controls preload='metadata' className='w-full' />
			) : (
				placeholder(t("noAudio"), true)
			)}
			{caption && (
				<figcaption className='mt-1 text-center text-xs text-muted-foreground'>
					{caption}
				</figcaption>
			)}
		</figure>
	);
}

export function ReadOnlyVideoBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const fileName = getString(content, "fileName");
	const attachmentId = getString(content, "attachmentId");
	const caption = getString(content, "caption");
	const youtubeEmbedUrl = url ? getYoutubeEmbedUrl(url) : null;

	return (
		<figure className='w-full'>
			{youtubeEmbedUrl ? (
				<div className='aspect-video w-full overflow-hidden rounded-md'>
					<iframe
						src={youtubeEmbedUrl}
						title={caption || t("youtubeVideo")}
						className='size-full border-0'
						loading='lazy'
						allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
						allowFullScreen
					/>
				</div>
			) : url && isDirectVideoUrl(url) ? (
				<video
					src={url}
					controls
					preload='metadata'
					className='max-h-[520px] w-full rounded-md bg-black'
				/>
			) : attachmentId ? (
				<AttachedVideo
					attachmentId={attachmentId}
					fallback={
						<div className='flex min-h-14 items-center gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground'>
							<VideoIcon className='size-4' />
							{fileName || t("attachedVideo")}
						</div>
					}
				/>
			) : (
				<div
					className='flex min-h-14 items-center gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground'
					data-empty-placeholder=''
				>
					<VideoIcon className='size-4' />
					{t("noVideo")}
				</div>
			)}
			{caption && (
				<figcaption className='mt-1 text-center text-xs text-muted-foreground'>
					{caption}
				</figcaption>
			)}
		</figure>
	);
}

export function ReadOnlyBookmarkBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const title = getString(content, "title");
	const description = getString(content, "description");
	const siteName = getString(content, "siteName");
	const imageUrl = getString(content, "imageUrl");

	if (!url) {
		return (
			<div
				className='flex min-h-14 items-center gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground'
				data-empty-placeholder=''
			>
				<BookmarkIcon className='size-4' />
				{t("noBookmark")}
			</div>
		);
	}

	return (
		<a
			href={url}
			target='_blank'
			rel='noopener noreferrer'
			className='group flex w-full overflow-hidden rounded-xl border border-border transition-colors hover:bg-muted/30'
		>
			<div className='min-w-0 flex flex-1 flex-col justify-between p-3'>
				<div className='min-w-0'>
					<p className='line-clamp-2 text-sm font-medium'>
						{title || getHostname(url)}
					</p>
					{description && (
						<p className='mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground'>
							{description}
						</p>
					)}
				</div>
				<p className='mt-3 truncate text-xs text-muted-foreground'>
					{siteName || getHostname(url)}
				</p>
			</div>
			{imageUrl && (
				<ImageWithFallback
					src={imageUrl}
					wrapperClassName='w-40 shrink-0 border-l'
					className='h-full min-h-28 w-full object-cover'
				/>
			)}
		</a>
	);
}

export function ReadOnlyRichText({
	text,
	pageTitles,
}: {
	text: string;
	pageTitles?: Partial<PageMentionTitles>;
}) {
	return <InlineNodes nodes={parseInlineMarks(text)} pageTitles={pageTitles} />;
}

export const INLINE_COLOR_CLASSES: Record<BlockColorKey, Record<BlockColor, string>> = {
	text_color: {
		gray: "text-(--block-text-gray)",
		brown: "text-(--block-text-brown)",
		orange: "text-(--block-text-orange)",
		yellow: "text-(--block-text-yellow)",
		green: "text-(--block-text-green)",
		blue: "text-(--block-text-blue)",
		purple: "text-(--block-text-purple)",
		pink: "text-(--block-text-pink)",
		red: "text-(--block-text-red)",
	},
	background_color: {
		gray: "bg-(--block-bg-gray)",
		brown: "bg-(--block-bg-brown)",
		orange: "bg-(--block-bg-orange)",
		yellow: "bg-(--block-bg-yellow)",
		green: "bg-(--block-bg-green)",
		blue: "bg-(--block-bg-blue)",
		purple: "bg-(--block-bg-purple)",
		pink: "bg-(--block-bg-pink)",
		red: "bg-(--block-bg-red)",
	},
};

function InlineNodes({
	nodes,
	...context
}: {
	nodes: InlineNode[];
	pageTitles?: Partial<PageMentionTitles>;
	colorKeys?: BlockColorKey[];
}) {
	const { pageTitles, colorKeys = [] } = context;
	const isColored = colorKeys.length > 0;

	return (
		<Fragment>
			{nodes.map((node, index) => {
				switch (node.type) {
					case "text":
						return <Fragment key={index}>{node.text}</Fragment>;
					case "code":
						return (
							<code
								key={index}
								className={cn(
									"rounded px-1 py-0.5 font-mono text-[0.85em]",
									isColored ? "text-inherit" : "text-destructive",
									!colorKeys.includes("background_color") && "bg-muted",
								)}
							>
								{node.text}
							</code>
						);
					case "bold":
						return (
							<strong key={index} className='font-semibold'>
								<InlineNodes nodes={node.children} {...context} />
							</strong>
						);
					case "italic":
						return (
							<em key={index}>
								<InlineNodes nodes={node.children} {...context} />
							</em>
						);
					case "strike":
						return (
							<s key={index}>
								<InlineNodes nodes={node.children} {...context} />
							</s>
						);
					case "mention":
						return (
							<span
								key={index}
								className='rounded-sm bg-accent-soft px-0.5 font-medium text-ring'
							>
								@{node.name}
							</span>
						);
					case "page-mention":
						return (
							<PageMentionChip
								key={index}
								pageId={node.pageId}
								pageTitles={pageTitles}
							/>
						);
					case "database-mention":
						return (
							<DatabaseMentionChip key={index} databaseId={node.databaseId} />
						);
					case "link":
						return (
							<a
								key={index}
								href={node.href}
								target='_blank'
								rel='noopener noreferrer'
								className={cn(
									"underline underline-offset-2",
									isColored
										? "text-inherit"
										: "text-primary decoration-primary/50 hover:decoration-primary",
								)}
							>
								<InlineNodes nodes={node.children} {...context} />
							</a>
						);
					case "color":
						return (
							<span
								key={index}
								className={cn(
									INLINE_COLOR_CLASSES[node.key][node.color],
									node.key === "background_color" &&
										"rounded-sm box-decoration-clone px-0.5",
								)}
							>
								<InlineNodes
									nodes={node.children}
									pageTitles={pageTitles}
									colorKeys={[...colorKeys, node.key]}
								/>
							</span>
						);
				}
			})}
		</Fragment>
	);
}

export const CALLOUT_TONES = {
	default: { label: "Note", icon: "💡", className: "bg-muted" },
	info: { label: "Info", icon: "ℹ️", className: "bg-accent-soft" },
	success: { label: "Success", icon: "✅", className: "bg-success/10" },
	warning: { label: "Warning", icon: "⚠️", className: "bg-[#fbf3db] dark:bg-[#3a3220]" },
	danger: { label: "Danger", icon: "🚫", className: "bg-[#fdecec] dark:bg-danger/15" },
} as const;

export type CalloutTone = keyof typeof CALLOUT_TONES;

export function getCalloutTone(
	styleConfig: Record<string, unknown> | null,
): CalloutTone {
	const tone = styleConfig?.tone;

	return typeof tone === "string" && tone in CALLOUT_TONES
		? (tone as CalloutTone)
		: "default";
}

export function getCalloutSurface(
	styleConfig: Record<string, unknown> | null,
): string {
	return getBlockColor(styleConfig, "background_color")
		? ""
		: CALLOUT_TONES[getCalloutTone(styleConfig)].className;
}

export function getCalloutIcon(block: BlockContentProps["block"]): string {
	return (
		getString(getContent(block), "icon") ||
		CALLOUT_TONES[getCalloutTone(block.style_config)].icon
	);
}

export function ListMarker({ number }: { number?: number }) {
	return (
		<span
			aria-hidden='true'
			className='flex h-6 min-w-6 shrink-0 select-none items-center justify-center text-[15px] leading-6'
		>
			{number ? `${number}.` : "•"}
		</span>
	);
}

export function ReadOnlyListBlock({
	block,
	number,
}: BlockContentProps & { number?: number }) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");

	return (
		<div className='flex min-h-6 w-full items-start gap-1'>
			<ListMarker number={number} />

			<p className='min-w-0 flex-1 whitespace-pre-wrap text-[15px] leading-6 text-secondary-foreground dark:text-foreground'>
				{text ? <ReadOnlyRichText text={text} /> : <EmptyValue>{t("list")}</EmptyValue>}
			</p>
		</div>
	);
}

export function ReadOnlyCalloutBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");

	return (
		<div className={`flex w-full items-start gap-3 rounded-lg px-4 py-3.5 ${getCalloutSurface(block.style_config)}`}>
			<span aria-hidden='true' className='text-lg leading-6'>
				{getCalloutIcon(block)}
			</span>

			<p className='min-w-0 flex-1 whitespace-pre-wrap text-[15px] leading-6 text-secondary-foreground dark:text-foreground'>
				{text ? <ReadOnlyRichText text={text} /> : <EmptyValue>{t("callout")}</EmptyValue>}
			</p>
		</div>
	);
}

export function EmbedFrame({
	embed,
	title,
	url,
	layout = getEmbedLayout(null, embed.height),
	children,
}: {
	embed: ResolvedEmbed;
	title: string;
	url?: string;
	layout?: EmbedLayout;
	children?: ReactNode;
}) {
	const t = useTranslations("blocks");
	return (
		<div
			data-testid='embed-frame'
			style={{ width: `${layout.width}%` }}
			className={layout.align === "center" ? "relative mx-auto" : "relative"}
		>
			<div
				style={layout.aspectRatio ? { aspectRatio: layout.aspectRatio } : undefined}
				className='w-full overflow-hidden rounded-xl border'
			>
				<iframe
					title={title}
					src={embed.src}
					srcDoc={embed.srcDoc}
					height={layout.height ?? undefined}
					loading='lazy'
					referrerPolicy='strict-origin-when-cross-origin'
					sandbox={
						embed.srcDoc
							? "allow-scripts allow-popups allow-popups-to-escape-sandbox"
							: "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
					}
					allowFullScreen
					className={
						layout.aspectRatio
							? "block size-full border-0 bg-background"
							: "block w-full border-0 bg-background"
					}
				/>
			</div>
			{children}
			{url && (
				<a
					href={url}
					target='_blank'
					rel='noopener noreferrer'
					className='mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline'
				>
					<ExternalLinkIcon className='size-3' />
					{t("openIn")} {EMBED_PROVIDER_LABELS[embed.provider]}
				</a>
			)}
		</div>
	);
}

export function ReadOnlyEmbedBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const caption = getString(content, "caption");
	const embed = url ? resolveEmbed(url) : null;

	if (!url) {
		return <EmptyValue>{t("embed")}</EmptyValue>;
	}

	if (!embed) {
		return (
			<div className='rounded-md border border-dashed border-input p-3 text-sm text-muted-foreground'>
				{t("embedLinkUnsupported")}
			</div>
		);
	}

	return (
		<EmbedFrame
			embed={embed}
			title={caption || getHostname(url)}
			url={url}
			layout={getEmbedLayout(block.style_config, embed.height)}
		>
			{caption && (
				<p className='mt-1 text-center text-xs text-muted-foreground'>{caption}</p>
			)}
		</EmbedFrame>
	);
}

export function ReadOnlyMermaidBlock({ block }: BlockContentProps) {
	const t = useTranslations("blocks");
	const text = getString(getContent(block), "text");

	return text.trim() ? <MermaidDiagram code={text} /> : <EmptyValue>{t("mermaid")}</EmptyValue>;
}

const TOC_INDENT = { 1: "pl-0", 2: "pl-4", 3: "pl-8" } as const;

export function TableOfContentsBlock({ headings }: { headings: TocHeading[] }) {
	const t = useTranslations("blocks");
	const visible = headings.filter((heading) => heading.text.trim());

	if (visible.length === 0) {
		return (
			<p className='min-h-7 text-sm leading-7 text-muted-foreground'>
				{t("emptyToc")}
			</p>
		);
	}

	return (
		<nav aria-label={t("toc")} className='w-full'>
			<ul className='space-y-1'>
				{visible.map((heading) => (
					<li
						key={heading.id}
						className={TOC_INDENT[heading.level as keyof typeof TOC_INDENT]}
					>
						<a
							href={`#block-${heading.id}`}
							onClick={(event) => {
								const target = document.getElementById(`block-${heading.id}`);

								if (!target) return;

								event.preventDefault();
								target.scrollIntoView({ behavior: "smooth", block: "start" });
							}}
							className='block truncate rounded-sm text-sm leading-[22px] text-muted-foreground underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
						>
							{heading.text}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}
