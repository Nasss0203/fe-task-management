"use client";

import { useTranslations } from "next-intl";
import {
	createContext,
	useContext,
	useLayoutEffect,
	useRef,
	useState,
	type Dispatch,
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	type SetStateAction,
} from "react";

import { cn } from "@/shared/lib/utils";

export interface PreviewEditing {
	editingId: string | null;
	setEditingId: Dispatch<SetStateAction<string | null>>;
}

export const PreviewEditingContext = createContext<PreviewEditing | null>(null);

export const EDITABLE_TEXT_TYPES = new Set([
	"TEXT",
	"PARAGRAPH",
	"HEADER",
	"HEADING",
	"TODO",
	"LIST",
	"BULLETED_LIST",
	"NUMBERED_LIST",
	"QUOTE",
	"CALLOUT",
]);

function textClassName(type: string, level: unknown) {
	if (type === "HEADER" || type === "HEADING") {
		if (level === 2 || level === "2") return "text-[23px] font-semibold leading-8";
		if (level === 3 || level === "3") return "text-[19px] font-semibold leading-7";
		return "text-[30px] font-bold leading-[38px]";
	}
	if (type === "QUOTE") return "border-l-[3px] border-foreground pl-3.5 text-base leading-[26px]";
	return "text-[15px] leading-6";
}

interface EditableTextBlockProps {
	blockId: string;
	type: string;
	level?: unknown;
	text: string;
	prefix?: ReactNode;
	onTextChange: (blockId: string, text: string) => void;
	onInsertAfter?: (blockId: string) => string | null;
	onDelete?: (blockId: string) => string | null;
	children: ReactNode;
}

export function EditableTextBlock({
	blockId,
	type,
	level,
	text,
	prefix,
	onTextChange,
	onInsertAfter,
	onDelete,
	children,
}: EditableTextBlockProps) {
	const t = useTranslations("templatePreview");
	const editing = useContext(PreviewEditingContext);

	if (!editing) return children;

	if (editing.editingId !== blockId) {
		const startEditing = (event: MouseEvent<HTMLDivElement>) => {
			if ((event.target as Element).closest("input, a, button")) return;
			editing.setEditingId(blockId);
		};

		return (
			<div
				role='button'
				tabIndex={0}
				aria-label={t("editNamed", { name: text || t("emptyBlock") })}
				className='w-full cursor-text rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50'
				onClick={startEditing}
				onKeyDown={(event) => {
					if (event.key === "Enter" && event.target === event.currentTarget) {
						event.preventDefault();
						editing.setEditingId(blockId);
					}
				}}
			>
				{children}
			</div>
		);
	}

	return (
		<BlockTextarea
			blockId={blockId}
			className={textClassName(type, level)}
			text={text}
			prefix={prefix}
			editing={editing}
			onTextChange={onTextChange}
			onInsertAfter={onInsertAfter}
			onDelete={onDelete}
		/>
	);
}

function BlockTextarea({
	blockId,
	className,
	text,
	prefix,
	editing,
	onTextChange,
	onInsertAfter,
	onDelete,
}: Omit<EditableTextBlockProps, "type" | "level" | "children"> & {
	className: string;
	editing: PreviewEditing;
}) {
	const t = useTranslations("templatePreview");
	const [draft, setDraft] = useState(text);
	const ref = useRef<HTMLTextAreaElement>(null);

	useLayoutEffect(() => {
		const length = ref.current?.value.length ?? 0;
		ref.current?.setSelectionRange(length, length);
	}, []);

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) return;
		element.style.height = "auto";
		element.style.height = `${element.scrollHeight}px`;
	}, [draft]);

	const commit = () => {
		if (draft !== text) onTextChange(blockId, draft);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		const element = event.currentTarget;
		const atEnd =
			element.selectionStart === draft.length && element.selectionEnd === draft.length;

		if (event.key === "Enter" && !event.shiftKey && atEnd && onInsertAfter) {
			event.preventDefault();
			commit();
			const nextId = onInsertAfter(blockId);
			if (nextId) editing.setEditingId(nextId);
			return;
		}

		if (event.key === "Backspace" && draft === "" && onDelete) {
			event.preventDefault();
			const previousId = onDelete(blockId);
			editing.setEditingId(previousId);
			return;
		}

		if (event.key === "Escape") {
			event.preventDefault();
			element.blur();
		}
	};

	return (
		<div className='flex w-full items-start gap-2.5'>
			{prefix}
			<textarea
				ref={ref}
				autoFocus
				rows={1}
				value={draft}
				aria-label={t("blockText")}
				placeholder={t("typeSomething")}
				onChange={(event) => setDraft(event.target.value)}
				onKeyDown={handleKeyDown}
				onBlur={() => {
					commit();
					editing.setEditingId((current) => (current === blockId ? null : current));
				}}
				className={cn(
					"min-w-0 flex-1 resize-none overflow-hidden bg-transparent text-secondary-foreground outline-none placeholder:text-muted-foreground dark:text-foreground",
					className,
				)}
			/>
		</div>
	);
}
