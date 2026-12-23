"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import {
	BLOCK_COLOR_KEYS,
	BLOCK_COLORS,
	type BlockColor,
	type BlockColorKey,
	getBlockColor,
	getBlockColorProps,
	type PaletteColor,
	setBlockColor,
} from "@/entities/page-block/lib/block-colors";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { CustomColorForm } from "./custom-color-form";

const COLOR_NAMES = {
	gray: "Gray",
	brown: "Brown",
	orange: "Orange",
	yellow: "Yellow",
	green: "Green",
	blue: "Blue",
	purple: "Purple",
	pink: "Pink",
	red: "Red",
} as const satisfies Record<PaletteColor, string>;

function scrollIntoList(option: HTMLElement | null) {
	option?.scrollIntoView({ block: "nearest" });
}

const GROUP_LABELS = {
	text_color: "textColor",
	background_color: "backgroundColor",
} as const satisfies Record<BlockColorKey, string>;

const COLOR_CHOICES = [null, ...BLOCK_COLORS] as const;

export const BLOCK_COLOR_OPTIONS = BLOCK_COLOR_KEYS.flatMap((key) =>
	COLOR_CHOICES.map((color) => ({ key, color })),
);

interface BlockColorMenuProps {
	block: PageBlockNode;
	shareToken?: string;
	onClose?: () => void;
}

export function BlockColorMenu({
	block,
	shareToken,
	onClose,
}: BlockColorMenuProps) {
	const updateBlock = useUpdatePageBlock(shareToken);

	const select = (key: BlockColorKey, color: BlockColor | null) => {
		onClose?.();
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			styleConfig: setBlockColor(block, key, color),
		});
	};

	const groups =
		block.type === PageBlockType.DATABASE_VIEW
			? (["background_color"] as const)
			: BLOCK_COLOR_KEYS;

	return (
		<BlockColorOptions
			groups={groups}
			getCurrent={(key) => getBlockColor(block.style_config, key)}
			onSelect={select}
		/>
	);
}

export function useBlockColorLabel() {
	const t = useTranslations("blockMenu");
	const colorName = useTranslations("db.option.colors");

	return {
		groupLabel: (key: BlockColorKey) => t(GROUP_LABELS[key]),
		colorLabel: (color: PaletteColor | null) =>
			colorName(color ? COLOR_NAMES[color] : "Default"),
	};
}

interface BlockColorOptionsProps {
	groups?: readonly BlockColorKey[];
	activeIndex?: number;
	customInputRef?: (key: BlockColorKey, input: HTMLInputElement | null) => void;
	onCustomPress?: () => void;
	getCurrent: (key: BlockColorKey) => BlockColor | null | undefined;
	onSelect: (key: BlockColorKey, color: BlockColor | null) => void;
}

export function BlockColorOptions({
	groups = BLOCK_COLOR_KEYS,
	activeIndex,
	customInputRef,
	onCustomPress,
	getCurrent,
	onSelect,
}: BlockColorOptionsProps) {
	const { groupLabel, colorLabel } = useBlockColorLabel();

	return (
		<div className='max-h-[min(380px,var(--radix-popover-content-available-height))] overflow-y-auto p-1'>
			{groups.map((key, groupIndex) => {
				const current = getCurrent(key);
				return (
					<div key={key} role='group' aria-label={groupLabel(key)}>
						<p
							aria-hidden='true'
							className='px-2 py-1.5 text-xs font-medium text-muted-foreground'
						>
							{groupLabel(key)}
						</p>
						{COLOR_CHOICES.map((color, colorIndex) => (
							<button
								key={color ?? "default"}
								ref={
									activeIndex === groupIndex * COLOR_CHOICES.length + colorIndex
										? scrollIntoList
										: undefined
								}
								type='button'
								aria-pressed={color === current}
								data-active={
									activeIndex === groupIndex * COLOR_CHOICES.length + colorIndex ||
									undefined
								}
								onClick={() => onSelect(key, color)}
								className='flex h-[30px] w-full items-center gap-[9px] rounded-md px-2 text-left text-[13.5px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none data-active:bg-accent'
							>
								<span
									aria-hidden='true'
									style={
										getBlockColorProps(PageBlockType.TEXT, { [key]: color })
											?.style
									}
									className='flex size-5 items-center justify-center rounded border border-border/60 text-xs font-medium'
								>
									A
								</span>
								{colorLabel(color)}
								{color === current && (
									<Check aria-hidden='true' className='ml-auto size-3.5' />
								)}
							</button>
						))}
						<CustomColorForm
							colorKey={key}
							current={current ?? null}
							otherColor={
								getCurrent(
									key === "text_color" ? "background_color" : "text_color",
								) ?? null
							}
							inputRef={(input) => customInputRef?.(key, input)}
							onPress={onCustomPress}
							onApply={(color) => onSelect(key, color)}
						/>
					</div>
				);
			})}
		</div>
	);
}
