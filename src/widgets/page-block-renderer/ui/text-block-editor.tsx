"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useLiveBlockText } from "@/entities/page-block/model/use-live-block-text";
import { BlockDraftAuthor } from "@/entities/page-block/ui/block-draft-author";
import { keepBlockColors } from "@/entities/page-block/lib/block-colors";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	useCreatePageBlock,
	useCreatePageBlockColumns,
	useDeletePageBlock,
	useWrapInSection,
	useTransformToDatabaseBlock,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";
import {
	type MarkdownShortcut,
	matchMarkdownShortcut,
} from "@/entities/page-block/lib/match-markdown-shortcut";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import {
	PageBlockCommand,
	PageBlockCommandMenu,
} from "@/widgets/page-block-editor/ui/page-block-command-menu";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/popover";
import { usePageBlockEditor } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import {
	encodeInline,
	sliceRuns,
	toUnformattedText,
} from "@/entities/page-block/lib/inline-runs";
import { cn } from "@/shared/lib/utils";
import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";

interface TextBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

function getText(block: PageBlockNode): string {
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

export function TextBlockEditor({ block, shareToken }: TextBlockEditorProps) {
	const t = useTranslations("blocks");
	const transformToDatabaseBlock = useTransformToDatabaseBlock();
	const deleteBlock = useDeletePageBlock(shareToken);
	const createBlock = useCreatePageBlock(shareToken);
	const createColumns = useCreatePageBlockColumns(shareToken);
	const wrapInSection = useWrapInSection(shareToken);

	const [value, setValue] = useState(() => getText(block));

	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const inline = useInlineMarks({
		pageId: block.page_id,
		enabled: !shareToken,
		fieldRef: textareaRef,
		value,
		setValue,
		className: "text-[15px] leading-6 text-secondary-foreground dark:text-foreground",
	});

	const [commandOpen, setCommandOpen] = useState(false);
	const [slashIndex, setSlashIndex] = useState<number | null>(null);

	const updateBlock = useUpdatePageBlock(shareToken);
	const { focusBlockId, requestFocus, clearFocus, getPreviousBlockId } =
		usePageBlockEditor();

	const resizeTextarea = (textarea?: HTMLTextAreaElement) => {
		const element = textarea ?? textareaRef.current;

		if (!element) return;

		element.style.height = "auto";
		element.style.height = `${element.scrollHeight}px`;
	};


	useEffect(() => {
		resizeTextarea();
	}, [value]);

	const applyShortcut = async (
		{ type, content, styleConfig }: MarkdownShortcut,
		text: string,
	) => {
		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
			type,
			content:
				content && {
					...content,
					text: type === PageBlockType.CODE ? toUnformattedText(text) : text,
				},
			styleConfig: keepBlockColors(block.style_config, styleConfig),
		});

		requestFocus(block.id);
	};

	const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
		const textarea = event.target;

		const nextValue = textarea.value;

		const cursor = textarea.selectionStart;

		const runs = inline.change(event);

		resizeTextarea(textarea);

		const shortcut = matchMarkdownShortcut(nextValue, cursor);

		if (shortcut) {
			setCommandOpen(false);
			setSlashIndex(null);
			void applyShortcut(shortcut, encodeInline(sliceRuns(runs, cursor)));
			return;
		}

		if (cursor > 0 && nextValue[cursor - 1] === "/") {
			setSlashIndex(cursor - 1);

			setCommandOpen(true);

			return;
		}

		setCommandOpen(false);
		setSlashIndex(null);
	};

	const handleSlashSelect = async ({
		type,
		styleConfig,
		viewType,
		columnCount,
	}: PageBlockCommand) => {
		if (slashIndex === null) {
			return;
		}

		if (type === PageBlockType.SECTION) {
			setCommandOpen(false);
			setSlashIndex(null);
			const text = inline.without(slashIndex, slashIndex + 1);
			setValue(text);
			if (text !== getText(block)) {
				await updateBlock.mutateAsync({
					blockId: block.id,
					pageId: block.page_id,
					content: { text },
				});
			}
			await wrapInSection.mutateAsync({
				blockId: block.id,
				pageId: block.page_id,
				parentBlockId: block.parent_block_id,
			});
			return;
		}

		if (columnCount) {
			setCommandOpen(false);
			setSlashIndex(null);
			// This block (without the "/") becomes the first column.
			const text = inline.without(slashIndex, slashIndex + 1);
			setValue(text);
			if (text !== getText(block)) {
				await updateBlock.mutateAsync({
					blockId: block.id,
					pageId: block.page_id,
					content: { text },
				});
			}
			await createColumns.mutateAsync({
				pageId: block.page_id,
				parentBlockId: block.parent_block_id,
				blockId: block.id,
				count: columnCount,
			});
			return;
		}

		setCommandOpen(false);

		const nextValue =
			inline.without(slashIndex, slashIndex + 1);

		setSlashIndex(null);

		if (type === PageBlockType.DATABASE_VIEW) {
			if (shareToken) return;

			await transformToDatabaseBlock.mutateAsync({
				blockId: block.id,
				pageId: block.page_id,
				name: t("untitled"),
				viewType,
				styleConfig: keepBlockColors(block.style_config, null),
			});

			return;
		}

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			type,

			content:
				type === PageBlockType.DIVIDER
					? null
					: {
							text:
								type === PageBlockType.CODE
									? toUnformattedText(nextValue)
									: nextValue,
						},

			styleConfig: keepBlockColors(block.style_config, styleConfig),
		});

		if (type === PageBlockType.TEXT) {
			requestFocus(block.id);
		}
	};

	const saveText = () => {
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text: value,
			},
		});
	};

	const live = useLiveBlockText({
		block,
		enabled: !shareToken,
		stored: value,
		serverStored: getText(block),
		elementRef: textareaRef,
		apply: setValue,
		save: saveText,
	});

	const handleBlur = () => {
		if (commandOpen) {
			return;
		}

		live.onBlur();
	};

	const handleKeyDown = async (
		event: React.KeyboardEvent<HTMLTextAreaElement>,
	) => {
		if (inline.handleKeyDown(event)) return;

		if (event.key === "Backspace" && value.length === 0) {
			event.preventDefault();

			const previousBlockId = getPreviousBlockId(block.id);

			if (!previousBlockId) {
				return;
			}

			await deleteBlock.mutateAsync({
				blockId: block.id,
				pageId: block.page_id,
			});

			requestFocus(previousBlockId);

			return;
		}

		if (event.key !== "Enter" || event.shiftKey) {
			return;
		}

		event.preventDefault();

		const textarea = event.currentTarget;

		const start = textarea.selectionStart;

		const end = textarea.selectionEnd;

		const before = inline.slice(0, start);

		const after = inline.slice(end);

		setValue(before);

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text: before,
			},
		});

		const newBlock = await createBlock.mutateAsync({
			pageId: block.page_id,

			parentBlockId: block.parent_block_id,

			afterBlockId: block.id,

			type: PageBlockType.TEXT,

			content: {
				text: after,
			},

			styleConfig: {},
			dataConfig: {},
		});

		requestFocus(newBlock.id);
	};

	useEffect(() => {
		if (focusBlockId !== block.id) {
			return;
		}

		const textarea = textareaRef.current;

		if (!textarea) {
			return;
		}

		textarea.focus();

		const length = textarea.value.length;

		textarea.setSelectionRange(length, length);

		clearFocus();
	}, [focusBlockId, block.id, clearFocus]);

	const closeCommand = () => {
		setCommandOpen(false);
		setSlashIndex(null);
	};

	return (
		<Popover
			open={commandOpen}
			onOpenChange={(open) => {
				if (!open) closeCommand();
			}}
		>
			<PopoverAnchor asChild>
				<div className='relative w-full'>
					{inline.layer}
					<BlockDraftAuthor name={live.author} />
					<textarea
						ref={textareaRef}
						rows={1}
						placeholder={t("typeSlash")}
						onChange={handleChange}
						onKeyDown={handleKeyDown}
						{...inline.fieldProps}
						onBlur={() => {
							if (inline.handleBlur()) handleBlur();
						}}
						className={cn(
					`
		        block
		        min-h-6
		        w-full
		        resize-none
		        overflow-hidden
		        border-0
		        bg-transparent
		        p-0
		        text-[15px]
		        leading-6
		        text-secondary-foreground dark:text-foreground
		        outline-none
		        placeholder:text-transparent
		        focus:placeholder:text-muted-foreground/50
		        focus-visible:ring-0
		      `,
					inline.fieldClassName,
				)}
					/>
					{inline.overlay}
				</div>
			</PopoverAnchor>

			<PopoverContent
				side='bottom'
				align='start'
				sideOffset={4}
				collisionPadding={12}
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					textareaRef.current?.focus();
				}}
				className='w-auto border-0 bg-transparent p-0 shadow-none'
			>
				<PageBlockCommandMenu
					onSelect={handleSlashSelect}
					onClose={closeCommand}
					allowDatabase={!shareToken}
				/>
			</PopoverContent>
		</Popover>
	);
}
