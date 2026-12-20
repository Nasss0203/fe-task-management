"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useLiveBlockText } from "@/entities/page-block/model/use-live-block-text";
import { BlockDraftAuthor } from "@/entities/page-block/ui/block-draft-author";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	useCreatePageBlock,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import {
	getContent,
	getString,
	ListMarker,
} from "@/entities/page-block/ui/read-only-block-content";
import {
	useBlockAutoFocus,
	usePageBlockEditor,
} from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { cn } from "@/shared/lib/utils";
import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";
import { useBlockMentions } from "@/features/mention-picker";
import { tokensToDisplay } from "@/entities/comment/lib/mention-text";

interface ListBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

export function ListBlockEditor({ block, shareToken }: ListBlockEditorProps) {
	const t = useTranslations("blocks");
	const [value, setValue] = useState(
		() => tokensToDisplay(getString(getContent(block), "text")).text,
	);

	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const mentions = useBlockMentions({
		pageId: block.page_id,
		enabled: !shareToken,
		storedText: getString(getContent(block), "text"),
		value: value,
		setValue: setValue,
	});
	const inlineMarks = useInlineMarks(
		value,
		setValue,
		"text-[15px] leading-6 text-secondary-foreground dark:text-foreground",
		mentions.toStored(value),
		mentions.pageTitles,
	);

	const updateBlock = useUpdatePageBlock(shareToken);
	const createBlock = useCreatePageBlock(shareToken);
	const { requestFocus } = usePageBlockEditor();

	const isNumbered = block.type === PageBlockType.NUMBERED_LIST;

	const resizeTextarea = (textarea?: HTMLTextAreaElement) => {
		const element = textarea ?? textareaRef.current;

		if (!element) return;

		element.style.height = "auto";
		element.style.height = `${element.scrollHeight}px`;
	};


	useEffect(() => {
		resizeTextarea();
	}, [value]);

	const turnIntoText = async () => {
		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
			type: PageBlockType.TEXT,
			content: { text: mentions.toStored(value) },
		});

		requestFocus(block.id);
	};

	const saveText = () => {
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: { text: mentions.toStored(value) },
		});
	};

	const live = useLiveBlockText({
		block,
		enabled: !shareToken,
		stored: mentions.toStored(value),
		serverStored: getString(getContent(block), "text"),
		elementRef: textareaRef,
		apply: (stored) => setValue(tokensToDisplay(stored).text),
		save: saveText,
	});

	const handleBlur = () => {
		live.onBlur();
	};

	const handleKeyDown = async (
		event: React.KeyboardEvent<HTMLTextAreaElement>,
	) => {
		if (mentions.handleKeyDown(event)) return;
		if (inlineMarks.handleKeyDown(event)) return;

		const textarea = event.currentTarget;

		if (
			event.key === "Backspace" &&
			textarea.selectionStart === 0 &&
			textarea.selectionEnd === 0
		) {
			event.preventDefault();
			await turnIntoText();
			return;
		}

		if (event.key !== "Enter" || event.shiftKey) return;

		event.preventDefault();

		if (!value) {
			await turnIntoText();
			return;
		}

		const before = value.slice(0, textarea.selectionStart);
		const after = value.slice(textarea.selectionEnd);

		setValue(before);

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,
			content: { text: mentions.toStored(before) },
		});

		const newBlock = await createBlock.mutateAsync({
			pageId: block.page_id,
			parentBlockId: block.parent_block_id,
			afterBlockId: block.id,
			type: block.type,
			content: { text: mentions.toStored(after) },
			styleConfig: {},
			dataConfig: {},
		});

		requestFocus(newBlock.id);
	};

	useBlockAutoFocus(block.id, textareaRef);

	return (
		<div className='flex min-h-6 w-full items-start gap-1'>
			<ListMarker
				number={isNumbered ? (block.list_number ?? 1) : undefined}
			/>

			<div className='relative min-w-0 flex-1'>
				{mentions.highlight(
					"text-[15px] leading-6 text-secondary-foreground dark:text-foreground",
					!inlineMarks.textareaClassName,
				)}
				<BlockDraftAuthor name={live.author} />
				<textarea
					ref={textareaRef}
					value={value}
					rows={1}
					placeholder={t("list")}
					aria-label={
						isNumbered ? t("numberedItem") : t("bulletedItem")
					}
					onChange={(event) => {
						setValue(event.target.value);
						mentions.track(event.target);
						resizeTextarea(event.target);
					}}
					onKeyDown={handleKeyDown}
					{...mentions.comboboxProps}
					onFocus={inlineMarks.onFocus}
					onBlur={() => {
						inlineMarks.onBlur();
					mentions.close();
						handleBlur();
					}}
					className={cn(
						`block min-h-6 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[15px] leading-6 text-secondary-foreground dark:text-foreground outline-none placeholder:text-muted-foreground/40 focus-visible:ring-0`,
						mentions.fieldClassName,
						inlineMarks.textareaClassName,
					)}
				/>
				{inlineMarks.preview}
				{mentions.menu}
			</div>
		</div>
	);
}
