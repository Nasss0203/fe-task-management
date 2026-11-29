"use client";

import { useTranslations } from "next-intl";
import { LinkIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	EMBED_ASPECTS,
	EMBED_WIDTHS,
	type EmbedAspect,
	type EmbedLayout,
	getEmbedLayout,
	isValidEmbedHeight,
	MAX_EMBED_HEIGHT,
	MIN_EMBED_HEIGHT,
} from "@/entities/page-block/lib/embed-layout";
import { resolveEmbed } from "@/entities/page-block/lib/resolve-embed";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import {
	EmbedFrame,
	getContent,
	getString,
} from "@/entities/page-block/ui/read-only-block-content";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

interface EmbedBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

const ASPECT_LABELS: Record<EmbedAspect, string> = {
	auto: "Auto",
	"16:9": "16:9",
	"4:3": "4:3",
	"1:1": "1:1",
	custom: "Custom",
};

const OVERLAY_BUTTON =
	"rounded-md border border-input bg-background/90 px-2 py-1 text-xs font-medium shadow-xs hover:bg-accent";

function OptionButton({
	active,
	disabled,
	onClick,
	children,
}: {
	active: boolean;
	disabled?: boolean;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type='button'
			aria-pressed={active}
			disabled={disabled}
			onClick={onClick}
			className={cn(
				"h-7 flex-1 rounded-md border border-input px-2 text-xs transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
				active && "border-primary bg-primary/10 text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function EmbedDisplayMenu({
	layout,
	onChange,
}: {
	layout: EmbedLayout;
	onChange: (patch: Record<string, unknown>) => void;
}) {
	const t = useTranslations("blocks");
	const [heightInput, setHeightInput] = useState(String(layout.height ?? 360));

	const commitHeight = () => {
		const height = Number(heightInput);

		if (isValidEmbedHeight(height)) {
			onChange({ aspect: "custom", height });
		} else {
			setHeightInput(String(layout.height ?? 360));
		}
	};

	return (
		<div className='space-y-3 text-xs'>
			<div className='space-y-1.5'>
				<p className='font-medium text-muted-foreground'>{t("width")}</p>
				<div className='flex gap-1'>
					{EMBED_WIDTHS.map((width) => (
						<OptionButton
							key={width}
							active={layout.width === width}
							onClick={() => onChange({ width })}
						>
							{width}%
						</OptionButton>
					))}
				</div>
			</div>

			<div className='space-y-1.5'>
				<p className='font-medium text-muted-foreground'>{t("align")}</p>
				<div className='flex gap-1'>
					{(["left", "center"] as const).map((align) => (
						<OptionButton
							key={align}
							active={layout.align === align}
							disabled={layout.width === 100}
							onClick={() => onChange({ align })}
						>
							{align === "left" ? t("left") : t("center")}
						</OptionButton>
					))}
				</div>
			</div>

			<div className='space-y-1.5'>
				<p className='font-medium text-muted-foreground'>{t("size")}</p>
				<div className='flex flex-wrap gap-1'>
					{EMBED_ASPECTS.map((aspect) => (
						<OptionButton
							key={aspect}
							active={layout.aspect === aspect}
							onClick={() =>
								aspect === "custom"
									? commitHeight()
									: onChange({ aspect })
							}
						>
							{aspect === "auto" || aspect === "custom" ? t(`aspect.${aspect}`) : ASPECT_LABELS[aspect]}
						</OptionButton>
					))}
				</div>
				<label className='flex items-center gap-2 pt-1'>
					<span className='text-muted-foreground'>{t("height")}</span>
					<input
						type='number'
						min={MIN_EMBED_HEIGHT}
						max={MAX_EMBED_HEIGHT}
						step={10}
						value={heightInput}
						aria-label={t("embedHeight")}
						onChange={(event) => setHeightInput(event.target.value)}
						onBlur={commitHeight}
						onKeyDown={(event) => {
							if (event.key === "Enter") commitHeight();
						}}
						className='h-7 w-20 rounded-md border border-input bg-background px-2 outline-none focus:border-ring'
					/>
					<span className='text-faint'>px</span>
				</label>
			</div>
		</div>
	);
}

export function EmbedBlockEditor({ block, shareToken }: EmbedBlockEditorProps) {
	const t = useTranslations("blocks");
	const content = getContent(block);
	const url = getString(content, "url");
	const caption = getString(content, "caption");
	const embed = url ? resolveEmbed(url) : null;

	const [editing, setEditing] = useState(false);
	const [urlInput, setUrlInput] = useState(url);
	const [invalid, setInvalid] = useState(false);
	const [captionInput, setCaptionInput] = useState(caption);
	const [syncedCaption, setSyncedCaption] = useState(caption);

	if (caption !== syncedCaption) {
		setSyncedCaption(caption);
		setCaptionInput(caption);
	}

	const updateBlock = useUpdatePageBlock(shareToken);

	const handleSave = () => {
		const nextUrl = urlInput.trim();
		const resolved = resolveEmbed(nextUrl);

		if (!resolved) {
			setInvalid(true);
			return;
		}

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			type: PageBlockType.EMBED,
			content: { ...content, url: nextUrl },
		});

		setInvalid(false);
		setEditing(false);
	};

	const saveCaption = () => {
		const nextCaption = captionInput.trim();

		if (nextCaption === caption) return;

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: { ...content, caption: nextCaption },
		});
	};

	const saveStyle = (patch: Record<string, unknown>) => {
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			styleConfig: { ...block.style_config, ...patch },
		});
	};

	if (!embed || editing) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<div className='flex items-center gap-2'>
					<div className='flex shrink-0 items-center text-muted-foreground'>
						<LinkIcon className='size-4' />
					</div>

					<input
						type='url'
						value={urlInput}
						autoFocus={editing}
						aria-label={t("embedLink")}
						aria-invalid={invalid}
						placeholder={t("pasteEmbed")}
						onChange={(event) => {
							setUrlInput(event.target.value);
							setInvalid(false);
						}}
						onKeyDown={(event) => {
							if (event.key === "Enter") handleSave();

							if (event.key === "Escape" && embed) setEditing(false);
						}}
						className='h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] outline-none transition-colors placeholder:text-faint focus:border-ring focus:ring-[0.5px] focus:ring-ring'
					/>

					<button
						type='button'
						onClick={handleSave}
						disabled={!urlInput.trim()}
						className='inline-flex h-7.5 items-center rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50'
					>
						{t("embed")}
					</button>
				</div>

				{(invalid || (url && !embed)) && (
					<p role='alert' className='mt-2 text-xs text-destructive'>
						{t("embedUnsupported")}
					</p>
				)}
			</div>
		);
	}

	const layout = getEmbedLayout(block.style_config, embed.height);

	return (
		<div className='group/embed w-full'>
			<EmbedFrame embed={embed} title={caption || url} url={url} layout={layout}>
				<div className='absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover/embed:opacity-100 has-[[data-state=open]]:opacity-100'>
					<Popover>
						<PopoverTrigger asChild>
							<button type='button' className={OVERLAY_BUTTON}>
								{t("display")}
							</button>
						</PopoverTrigger>
						<PopoverContent side='bottom' align='end' className='w-64 p-3'>
							<EmbedDisplayMenu layout={layout} onChange={saveStyle} />
						</PopoverContent>
					</Popover>

					<button
						type='button'
						onClick={() => {
							setUrlInput(url);
							setEditing(true);
						}}
						className={OVERLAY_BUTTON}
					>
						{t("changeLink")}
					</button>
				</div>

				<input
					value={captionInput}
					maxLength={500}
					aria-label={t("embedCaption")}
					placeholder={t("addCaption")}
					onChange={(event) => setCaptionInput(event.target.value)}
					onBlur={saveCaption}
					className='mt-1.5 w-full border-0 bg-transparent px-0 text-[13px] text-muted-foreground outline-none placeholder:text-faint'
				/>
			</EmbedFrame>
		</div>
	);
}
