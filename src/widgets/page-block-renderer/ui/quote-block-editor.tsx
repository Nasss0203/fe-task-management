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
	useBlockAutoFocus,
	usePageBlockEditor,
} from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { cn } from "@/shared/lib/utils";
import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";

interface QuoteBlockEditorProps {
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

export function QuoteBlockEditor({ block, shareToken }: QuoteBlockEditorProps) {
	const t = useTranslations("blocks");
	const [value, setValue] = useState(() => getText(block));

	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const inline = useInlineMarks({
		pageId: block.page_id,
		enabled: !shareToken,
		fieldRef: textareaRef,
		value,
		setValue,
		className: "text-base leading-[26px] text-secondary-foreground",
	});


	const updateBlock = useUpdatePageBlock(shareToken);

	const createBlock = useCreatePageBlock(shareToken);

	const { requestFocus } = usePageBlockEditor();


	const resizeTextarea = (textarea?: HTMLTextAreaElement) => {
		const element = textarea ?? textareaRef.current;

		if (!element) return;

		element.style.height = "auto";

		element.style.height = `${element.scrollHeight}px`;
	};

	useEffect(() => {
		resizeTextarea();
	}, [value]);

	const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
		inline.change(event);

		resizeTextarea(event.target);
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
		live.onBlur();
	};

	const handleKeyDown = async (
		event: React.KeyboardEvent<HTMLTextAreaElement>,
	) => {
		if (inline.handleKeyDown(event)) return;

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

	useBlockAutoFocus(block.id, textareaRef);

	return (
		<div className='flex min-h-[26px] w-full'>
			<div className='mr-3.5 w-[3px] shrink-0 rounded-full bg-foreground' />

			<div className='relative min-w-0 flex-1'>
				{inline.layer}
				<BlockDraftAuthor name={live.author} />
				<textarea
					ref={textareaRef}
					rows={1}
					placeholder={t("quote")}
					onChange={handleChange}
					onKeyDown={handleKeyDown}
					{...inline.fieldProps}
					onBlur={() => {
						if (inline.handleBlur()) handleBlur();
					}}
					className={cn(
						`
	          block
	          min-h-[26px]
	          w-full
	          resize-none
	          overflow-hidden
	          border-0
	          bg-transparent
	          p-0
	          text-base
	          leading-[26px]
	          text-secondary-foreground
	          outline-none
	          placeholder:text-muted-foreground/40
	          focus-visible:ring-0
	        `,
						inline.fieldClassName,
					)}
				/>
				{inline.overlay}
			</div>
		</div>
	);
}
