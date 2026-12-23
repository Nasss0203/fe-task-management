"use client";

import { useTranslations } from "next-intl";
import { NativeCheckbox } from "@/shared/ui/native-checkbox";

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

interface TodoBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

function getTodoContent(block: PageBlockNode) {
	const content = block.content;

	if (content && typeof content === "object" && !Array.isArray(content)) {
		return {
			text:
				"text" in content && typeof content.text === "string"
					? content.text
					: "",

			checked:
				"checked" in content && typeof content.checked === "boolean"
					? content.checked
					: false,
		};
	}

	return {
		text: "",
		checked: false,
	};
}

export function TodoBlockEditor({ block, shareToken }: TodoBlockEditorProps) {
	const t = useTranslations("blocks");
	const initial = getTodoContent(block);

	const [text, setText] = useState(() => initial.text);

	const [checked, setChecked] = useState(initial.checked);

	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const textTone = checked
		? "text-faint line-through"
		: "text-secondary-foreground dark:text-foreground";
	const inline = useInlineMarks({
		pageId: block.page_id,
		enabled: !shareToken,
		fieldRef: textareaRef,
		value: text,
		setValue: setText,
		className: cn("text-[15px] leading-6", textTone),
	});


	const updateBlock = useUpdatePageBlock(shareToken);

	const createBlock = useCreatePageBlock(shareToken);

	const { requestFocus } = usePageBlockEditor();

	useEffect(() => {
		const content = getTodoContent(block);

		setChecked(content.checked);
	}, [block]);

	const resizeTextarea = (textarea?: HTMLTextAreaElement) => {
		const element = textarea ?? textareaRef.current;

		if (!element) return;

		element.style.height = "auto";

		element.style.height = `${element.scrollHeight}px`;
	};

	useEffect(() => {
		resizeTextarea();
	}, [text]);

	const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
		inline.change(event);

		resizeTextarea(event.target);
	};

	const handleCheckedChange = async (nextChecked: boolean) => {
		setChecked(nextChecked);

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text,
				checked: nextChecked,
			},
		});
	};

	const saveText = () => {
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text,
				checked,
			},
		});
	};

	const live = useLiveBlockText({
		block,
		enabled: !shareToken,
		stored: text,
		serverStored: getTodoContent(block).text,
		elementRef: textareaRef,
		apply: setText,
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

		// Giữ phần trước cursor trong TODO hiện tại
		setText(before);

		await updateBlock.mutateAsync({
			blockId: block.id,
			pageId: block.page_id,

			content: {
				text: before,
				checked,
			},
		});

		// Tạo TEXT block mới phía dưới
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
		<div className='flex min-h-6 w-full items-start gap-2.5'>
			<NativeCheckbox
				checked={checked}
				onChange={(event) => handleCheckedChange(event.target.checked)}
				className='
          mt-1
          size-4
          shrink-0
          cursor-pointer
        '
			/>

			<div className='relative min-w-0 flex-1'>
				{inline.layer}
				<BlockDraftAuthor name={live.author} />
				<textarea
					ref={textareaRef}
					rows={1}
					placeholder={t("todo")}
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
	          outline-none
	          placeholder:text-muted-foreground/40
	          focus-visible:ring-0
	        `,
						textTone,
						inline.fieldClassName,
					)}
				/>
				{inline.overlay}
			</div>
		</div>
	);
}
