"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useLiveBlockText } from "@/entities/page-block/model/use-live-block-text";
import { BlockDraftAuthor } from "@/entities/page-block/ui/block-draft-author";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";

import {
	useCreatePageBlock,
	useDeletePageBlock,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";

import { PageBlockType } from "@/entities/page-block/model/page-block.types";

import { usePageBlockEditor } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { cn } from "@/shared/lib/utils";
import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";

interface HeadingBlockEditorProps {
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

function getHeadingLevel(block: PageBlockNode): 1 | 2 | 3 {
	const config = block.style_config;

	if (!config) {
		return 1;
	}

	const level = config.level;

	if (level === 2) {
		return 2;
	}

	if (level === 3) {
		return 3;
	}

	return 1;
}

const headingStyles: Record<1 | 2 | 3, string> = {
	1: "text-[30px] font-bold leading-[38px]",
	2: "text-[23px] font-semibold leading-8",
	3: "text-[19px] font-semibold leading-7",
};

export function HeadingBlockEditor({ block, shareToken }: HeadingBlockEditorProps) {
	const t = useTranslations("blocks");
	const [value, setValue] = useState(() => getText(block));

	const inputRef = useRef<HTMLInputElement>(null);

	const level = getHeadingLevel(block);

	const headingClass = headingStyles[level];

	const inline = useInlineMarks({
		pageId: block.page_id,
		enabled: !shareToken,
		fieldRef: inputRef,
		value,
		setValue,
		className: cn(headingClass, "[--inline-bold:0px]"),
		singleLine: true,
	});
	const updateBlock = useUpdatePageBlock(shareToken);

	const deleteBlock = useDeletePageBlock(shareToken);

	const createBlock = useCreatePageBlock(shareToken);

	const { focusBlockId, requestFocus, clearFocus, getPreviousBlockId } =
		usePageBlockEditor();


	useEffect(() => {
		if (focusBlockId !== block.id) {
			return;
		}

		const input = inputRef.current;

		if (!input) {
			return;
		}

		input.focus();

		const length = input.value.length;

		input.setSelectionRange(length, length);

		clearFocus();
	}, [focusBlockId, block.id, clearFocus]);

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
		elementRef: inputRef,
		apply: setValue,
		save: saveText,
	});

	const handleBlur = () => {
		live.onBlur();
	};

	const handleKeyDown = async (
		event: React.KeyboardEvent<HTMLInputElement>,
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

		if (event.key !== "Enter") {
			return;
		}

		event.preventDefault();

		const input = event.currentTarget;

		const start = input.selectionStart ?? value.length;

		const end = input.selectionEnd ?? value.length;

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

	return (
		<div className='relative w-full'>
		{inline.layer}
		<BlockDraftAuthor name={live.author} />
		<input
			ref={inputRef}
			id={`block-${block.id}`}
			type='text'
			placeholder={t("headingLevel", { level })}
			onChange={(event) => {
				inline.change(event);
			}}
			onKeyDown={handleKeyDown}
			{...inline.fieldProps}
			onBlur={() => {
				if (inline.handleBlur()) handleBlur();
			}}
			className={`
                w-full
                border-0
                bg-transparent
                p-0
                outline-none
                placeholder:text-muted-foreground/40
                focus-visible:ring-0

                ${headingClass}
                ${inline.fieldClassName ?? ""}
            `}
		/>
		{inline.overlay}
		</div>
	);
}
