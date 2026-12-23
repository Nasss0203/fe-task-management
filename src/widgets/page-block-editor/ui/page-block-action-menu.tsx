"use client";

import { useTranslations } from "next-intl";
import {
	ArrowLeft,
	ChevronRight,
	ChevronsDownUp,
	ChevronsUpDown,
	Code2,
	Copy,
	Link,
	MessageSquare,
	Palette,
	RotateCcw,
	Trash2,
} from "lucide-react";

import { keepBlockColors } from "@/entities/page-block/lib/block-colors";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { toUnformattedText } from "@/entities/page-block/lib/inline-runs";

import {
	useCreatePageBlockColumns,
	useDeletePageBlock,
	useDuplicatePageBlock,
	useUpdatePageBlock,
	useWrapInSection,
} from "@/entities/page-block/model/page-block.mutations";

import { PageBlockType } from "@/entities/page-block/model/page-block.types";

import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
	CommandShortcut,
} from "@/shared/ui/command";

import { useState } from "react";

import { BlockColorMenu } from "./block-color-menu";
import { useIsInColumn, useIsInSection } from "./column-scope";
import {
	type CommandItemData,
	layoutBlocksFor,
	useCommandText,
	TURN_INTO_BLOCKS,
} from "./page-block-command-menu";
import { usePageBlockEditor } from "./page-block-editor-context";

interface PageBlockActionMenuProps {
	block: PageBlockNode;
	shareToken?: string;
	onClose?: () => void;
	/** Có thì hiện mục "Comment" để mở thread comment của block. */
	onComment?: () => void;
}

const COLLAPSIBLE_TYPES = new Set([
	PageBlockType.DATABASE_VIEW,
	PageBlockType.MERMAID,
]);

type MenuMode = "actions" | "turn-into" | "color";

export function getText(block: PageBlockNode): string {
	const content = block.content;

	if (
		content &&
		typeof content === "object" &&
		!Array.isArray(content) &&
		"text" in content &&
		typeof content.text === "string"
	) {
		return content.text;
	}

	return "";
}

export function PageBlockActionMenu({
	block,
	shareToken,
	onClose,
	onComment,
}: PageBlockActionMenuProps) {
	const t = useTranslations("blockMenu");
	const commandText = useCommandText();
	const [mode, setMode] = useState<MenuMode>("actions");

	const { requestFocus } = usePageBlockEditor();

	const duplicateBlock = useDuplicatePageBlock(shareToken);

	const updateBlock = useUpdatePageBlock(shareToken);

	const deleteBlock = useDeletePageBlock(shareToken);

	const createColumns = useCreatePageBlockColumns(shareToken);

	// Columns don't nest: "Turn into 2 columns" only outside a column.
	const turnIntoOptions = [
		...TURN_INTO_BLOCKS,
		...layoutBlocksFor(useIsInColumn(), useIsInSection()),
	];

	const wrapInSection = useWrapInSection(shareToken);

	const handleCopyLink = async () => {
		const url =
			`${window.location.origin}` +
			`/page/${block.page_id}` +
			`#block-${block.id}`;

		await navigator.clipboard.writeText(url);

		onClose?.();
	};

	const handleCopyCode = async () => {
		await navigator.clipboard.writeText(getText(block));

		onClose?.();
	};

	const handleToggleOpen = async () => {
		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
			isOpen: !block.is_open,
		});

		onClose?.();
	};

	const handleDuplicate = async () => {
		const copy = await duplicateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
		});

		requestFocus(copy.id);

		onClose?.();
	};

	const handleDelete = async () => {
		await deleteBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
		});

		onClose?.();
	};

	const isCurrentOption = (option: CommandItemData) =>
		option.type === block.type &&
		(option.type !== PageBlockType.HEADER ||
			Number(block.style_config?.level ?? 1) === option.styleConfig?.level);

	const handleTurnInto = async (option: CommandItemData) => {
		const { type } = option;

		if (isCurrentOption(option)) {
			onClose?.();
			return;
		}

		if (option.type === PageBlockType.SECTION) {
			onClose?.();
			await wrapInSection.mutateAsync({
				blockId: block.id,
				pageId: block.page_id,
				parentBlockId: block.parent_block_id,
			});
			return;
		}

		// This block becomes the first column; the others start empty.
		if (option.columnCount) {
			onClose?.();
			await createColumns.mutateAsync({
				pageId: block.page_id,
				parentBlockId: block.parent_block_id,
				blockId: block.id,
				count: option.columnCount,
			});
			return;
		}

		const text = getText(block);

		let content: Record<string, unknown> | null;

		switch (type) {
			case PageBlockType.DIVIDER:
			case PageBlockType.TABLE_OF_CONTENTS:
				content = null;
				break;

			case PageBlockType.TODO:
				content = {
					text,
					checked: false,
				};
				break;

			case PageBlockType.CODE:
				content = {
					text: toUnformattedText(text),
					language: "typescript",
				};
				break;

			default:
				content = {
					text,
				};
		}

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			type,

			content,

			styleConfig: keepBlockColors(block.style_config, option.styleConfig),

			/**
			 * Nếu block trước đó là loại
			 * có data config riêng thì
			 * không mang theo khi transform.
			 */
			dataConfig: null,
		});

		onClose?.();
	};

	if (mode === "color") {
		return (
			<div className='w-56 rounded-[9px] border bg-popover text-popover-foreground shadow-elevated'>
				<div className='flex h-9 items-center border-b px-2'>
					<button
						type='button'
						aria-label={t("back")}
						onClick={() => setMode("actions")}
						className='flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground'
					>
						<ArrowLeft className='size-4' />
					</button>

					<span className='ml-1 text-[13.5px] font-medium'>{t("color")}</span>
				</div>

				<BlockColorMenu
					block={block}
					shareToken={shareToken}
					onClose={onClose}
				/>
			</div>
		);
	}

	if (mode === "turn-into") {
		return (
			<Command
				className='
                    w-[280px]
                    max-h-[var(--radix-popover-content-available-height)]
                    rounded-[9px]
                    border
                    bg-popover
                    shadow-elevated
                '
			>
				<div className='flex h-9 items-center border-b px-2'>
					<button
						type='button'
						onClick={() => setMode("actions")}
						className='
                            flex
                            size-7
                            items-center
                            justify-center
                            rounded-md
                            text-muted-foreground
                            hover:bg-accent
                            hover:text-foreground
                        '
					>
						<ArrowLeft className='size-4' />
					</button>

					<span className='ml-1 text-[13.5px] font-medium'>{t("turnInto")}</span>
				</div>

				<CommandInput placeholder={t("searchBlocks")} className='h-9' />

				<CommandList className='max-h-[300px] min-h-0'>
					<CommandEmpty>{t("noResults")}</CommandEmpty>

					<CommandGroup>
						{turnIntoOptions.map((option) => {
							const Icon = option.icon;

							return (
								<CommandItem
									key={option.id}
									value={`${commandText(option).label} ${option.label}`}
									onSelect={() =>
										void handleTurnInto(option)
									}
									className='
                                            h-[30px]
                                            cursor-pointer
                                            gap-[9px]
                                            px-2
                                            text-[13.5px]
                                        '
								>
									<Icon className='size-[15px] text-muted-foreground' />

									<span>{commandText(option).label}</span>

									{isCurrentOption(option) && (
										<span className='ml-auto text-xs text-muted-foreground'>
											{t("current")}
										</span>
									)}
								</CommandItem>
							);
						})}
					</CommandGroup>
				</CommandList>
			</Command>
		);
	}

	return (
		<Command
			className='
                w-64
                max-h-[var(--radix-popover-content-available-height)]
                rounded-[9px]
                border
                bg-popover
                shadow-elevated
            '
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					onClose?.();
				}
			}}
		>
			<CommandInput placeholder={t("searchActions")} className='h-9' />

			<CommandList className='max-h-[380px] min-h-0'>
				<CommandEmpty>{t("noActions")}</CommandEmpty>

				{/* Block specific */}
				{block.type === PageBlockType.CODE && (
					<>
						<CommandGroup heading={t("code")}>
							<CommandItem
								onSelect={() => void handleCopyCode()}
								className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
							>
								<Code2 className='size-[15px]' />
								{t("copyCode")}
							</CommandItem>
						</CommandGroup>

						<CommandSeparator />
					</>
				)}

				{/* Main actions */}
				<CommandGroup>
					<CommandItem
						onSelect={() => setMode("turn-into")}
						className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
					>
						<RotateCcw className='size-[15px]' />

						<span>{t("turnInto")}</span>

						<ChevronRight className='ml-auto size-3 text-muted-foreground' />
					</CommandItem>

					<CommandItem
						onSelect={() => setMode("color")}
						className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
					>
						<Palette className='size-[15px]' />

						<span>{t("color")}</span>

						<ChevronRight className='ml-auto size-3 text-muted-foreground' />
					</CommandItem>

					{COLLAPSIBLE_TYPES.has(block.type) && (
						<CommandItem
							onSelect={() => void handleToggleOpen()}
							className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
						>
							{block.is_open ? (
								<ChevronsDownUp className='size-[15px]' />
							) : (
								<ChevronsUpDown className='size-[15px]' />
							)}
							{block.is_open ? t("collapse") : t("expand")}
						</CommandItem>
					)}

					<CommandItem
						onSelect={() => void handleCopyLink()}
						className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
					>
						<Link className='size-[15px]' />
						{t("copyLink")}
					</CommandItem>

					<CommandItem
						onSelect={() => void handleDuplicate()}
						className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
					>
						<Copy className='size-[15px]' />
						{t("duplicate")}
						<CommandShortcut>Ctrl+D</CommandShortcut>
					</CommandItem>

					{onComment && (
						<CommandItem
							onSelect={() => {
								onClose?.();
								onComment();
							}}
							className='h-[30px] cursor-pointer gap-[9px] text-[13.5px]'
						>
							<MessageSquare className='size-[15px]' />
							{t("comment")}
						</CommandItem>
					)}
				</CommandGroup>

				<CommandSeparator />

				<CommandGroup>
					<CommandItem
						onSelect={() => void handleDelete()}
						className='
                            h-[30px]
                            cursor-pointer
                            gap-[9px]
                            text-[13.5px]
                            text-destructive
                            data-[selected=true]:text-destructive
                        '
					>
						<Trash2 className='size-[15px]' />
						{t("delete")}
						<CommandShortcut>Del</CommandShortcut>
					</CommandItem>
				</CommandGroup>
			</CommandList>

			<div
				className='
                    border-t
                    px-3
                    py-2
                    text-[11px]
                    text-muted-foreground
                '
			>
				{t("blockPrefix")} {block.type}
			</div>
		</Command>
	);
}
