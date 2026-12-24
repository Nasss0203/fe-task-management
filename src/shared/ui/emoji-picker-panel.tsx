"use client";

import {
	type EmojiData,
	EmojiPicker,
	type EmojiPickerListCategoryHeaderProps,
	type EmojiPickerListEmojiProps,
	type EmojiPickerListRowProps,
} from "frimousse";
import {
	Flag,
	Lightbulb,
	type LucideIcon,
	PawPrint,
	Plane,
	Shapes,
	Smile,
	Trophy,
	User,
	Utensils,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { loadEmojiData } from "@/shared/lib/emoji-data";
import { cn } from "@/shared/lib/utils";

const COLUMNS = 9;
const CATEGORY_ICONS: Record<number, LucideIcon> = {
	0: Smile,
	1: User,
	3: PawPrint,
	4: Utensils,
	5: Plane,
	6: Trophy,
	7: Lightbulb,
	8: Shapes,
	9: Flag,
};

function getCategoryOffsets(viewport: HTMLElement): number[] {
	return Array.from(
		viewport.querySelectorAll<HTMLElement>(
			"[frimousse-list-sizer] > [frimousse-category]",
		),
		(category) => category.offsetTop,
	);
}

function getVisibleCategory(viewport: HTMLElement): number {
	const offsets = getCategoryOffsets(viewport);
	const reachedEnd =
		viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
	if (reachedEnd) return offsets.length - 1;
	return offsets.findLastIndex((offset) => offset <= viewport.scrollTop + 1);
}

function CategoryHeader({
	category,
	...props
}: EmojiPickerListCategoryHeaderProps) {
	return (
		<div
			className='bg-popover px-2 py-1.5 text-xs font-medium text-muted-foreground'
			{...props}
		>
			{category.label}
		</div>
	);
}

function Row(props: EmojiPickerListRowProps) {
	return <div className='px-1' {...props} />;
}

function EmojiButton({ emoji, ...props }: EmojiPickerListEmojiProps) {
	return (
		<button
			type='button'
			title={emoji.label}
			className='flex size-9 items-center justify-center rounded-md text-2xl data-[active]:bg-muted data-[active]:ring-1 data-[active]:ring-foreground/20'
			{...props}
		>
			{emoji.emoji}
		</button>
	);
}

const LIST_COMPONENTS = { CategoryHeader, Row, Emoji: EmojiButton };

export default function EmojiPickerPanel({
	onSelect,
}: {
	onSelect: (emoji: string) => void;
}) {
	const t = useTranslations("emojiPicker");
	const locale = useLocale();
	const [failed, setFailed] = useState(false);
	const [search, setSearch] = useState("");
	const [categories, setCategories] = useState<EmojiData["categories"]>([]);
	const [visibleCategory, setVisibleCategory] = useState(0);
	const viewportRef = useRef<HTMLDivElement>(null);
	const searching = search.trim() !== "";

	const showCategory = (position: number) => {
		const viewport = viewportRef.current;
		if (!viewport) return;
		viewport.scrollTop = getCategoryOffsets(viewport)[position] ?? 0;
	};

	return (
		<EmojiPicker.Root
			locale={locale}
			columns={COLUMNS}
			resolveEmojiData={async (nextLocale) => {
				try {
					const data = await loadEmojiData(nextLocale);
					setCategories(data.categories);
					return data;
				} catch (error) {
					setFailed(true);
					throw error;
				}
			}}
			onEmojiSelect={({ emoji }) => onSelect(emoji)}
			className='flex h-full flex-col'
		>
			<div className='mx-2 flex shrink-0 items-center gap-1.5'>
				<EmojiPicker.Search
					autoFocus
					value={search}
					onChange={(event) => setSearch(event.target.value)}
					aria-label={t("search")}
					placeholder={t("search")}
					className='h-9 min-w-0 flex-1 appearance-none rounded-md border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'
				/>
				<EmojiPicker.SkinToneSelector
					aria-label={t("skinTone")}
					title={t("skinTone")}
					className='flex size-9 shrink-0 items-center justify-center rounded-md text-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				/>
			</div>
			<EmojiPicker.Viewport
				ref={viewportRef}
				onScroll={(event) =>
					setVisibleCategory(getVisibleCategory(event.currentTarget))
				}
				className='relative mt-2 min-h-0 flex-1 outline-none'
			>
				<EmojiPicker.Loading className='absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-muted-foreground'>
					{failed ? t("failed") : t("loading")}
				</EmojiPicker.Loading>
				<EmojiPicker.Empty className='absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-muted-foreground'>
					{t("empty")}
				</EmojiPicker.Empty>
				<EmojiPicker.List
					className='select-none pb-1'
					components={LIST_COMPONENTS}
				/>
			</EmojiPicker.Viewport>
			<div
				role='group'
				aria-label={t("categories")}
				className='flex h-11 shrink-0 items-center justify-between border-t px-2'
			>
				{categories.map((category, position) => {
					const Icon = CATEGORY_ICONS[category.index] ?? Shapes;
					const active = !searching && position === visibleCategory;

					return (
						<button
							key={category.index}
							type='button'
							aria-label={category.label}
							aria-current={active || undefined}
							title={category.label}
							disabled={searching}
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => showCategory(position)}
							className={cn(
								"flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors enabled:hover:bg-muted enabled:hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40",
								active && "bg-muted text-foreground",
							)}
						>
							<Icon className='size-4' />
						</button>
					);
				})}
			</div>
		</EmojiPicker.Root>
	);
}
