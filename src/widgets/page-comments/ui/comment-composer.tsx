"use client";

import { useTranslations } from "next-intl";
import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { tokensToDisplay } from "@/entities/comment/lib/mention-text";
import { useBlockMentions } from "@/features/mention-picker";
import { cn } from "@/shared/lib/utils";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/popover";

interface CommentComposerProps {
	placeholder: string;
	initialValue?: string;
	submitLabel: string;
	/** Tên người đang viết; có thì hiện avatar bên trái như Notion. */
	authorName?: string;
	/** Page để gợi ý người khi gõ `@`; không truyền thì tắt mention. */
	mentionPageId?: string;
	pending?: boolean;
	autoFocus?: boolean;
	className?: string;
	onSubmit: (body: string) => Promise<unknown>;
	onCancel?: () => void;
}

export function CommentComposer(props: CommentComposerProps) {
	const [round, setRound] = useState(0);

	return (
		<CommentComposerField
			key={round}
			{...props}
			autoFocus={props.autoFocus || round > 0}
			onSubmitted={() => setRound((current) => current + 1)}
		/>
	);
}

function CommentComposerField({
	placeholder,
	initialValue = "",
	submitLabel,
	authorName,
	mentionPageId,
	pending = false,
	autoFocus = false,
	className,
	onSubmit,
	onCancel,
	onSubmitted,
}: CommentComposerProps & { onSubmitted: () => void }) {
	const t = useTranslations("comments");
	const [value, setValue] = useState(() => tokensToDisplay(initialValue).text);
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const mentions = useBlockMentions({
		pageId: mentionPageId ?? "",
		enabled: Boolean(mentionPageId),
		storedText: initialValue,
		value,
		setValue,
	});

	const body = value.trim();

	// Tự cao lên theo số dòng
	useEffect(() => {
		const textarea = textareaRef.current;

		if (!textarea) return;

		textarea.style.height = "auto";
		textarea.style.height = `${textarea.scrollHeight}px`;
	}, [value]);

	const submit = async () => {
		if (!body || pending) return;

		await onSubmit(mentions.toStored(body));
		onSubmitted();
	};

	return (
		<div
			className={cn(
				"flex items-start gap-2 rounded-lg border border-input bg-background py-1.5 pr-1.5 pl-2.5 transition-colors focus-within:border-ring focus-within:ring-[0.5px] focus-within:ring-ring",
				className,
			)}
		>
			{authorName && (
				<Avatar className='mt-0.5 size-5.5 shrink-0'>
					<AvatarFallback className='bg-ring text-[9px] font-semibold text-white'>
						{authorName.charAt(0).toUpperCase()}
					</AvatarFallback>
				</Avatar>
			)}

			<div className='relative flex min-w-0 flex-1 items-end gap-2'>
				<Popover
					open={Boolean(mentions.menu)}
					onOpenChange={(open) => {
						if (!open) mentions.close();
					}}
				>
					<PopoverAnchor asChild>
						<div className='relative min-w-0 flex-1'>
							{mentions.highlight(
								"py-0.5 text-[13.5px] leading-6 text-foreground",
								true,
							)}
							<textarea
								ref={textareaRef}
								onScroll={(event) => {
									const overlay = event.currentTarget.previousElementSibling;

									if (overlay instanceof HTMLElement) {
										overlay.scrollTop = event.currentTarget.scrollTop;
									}
								}}
								value={value}
								rows={1}
								autoFocus={autoFocus}
								placeholder={placeholder}
								aria-label={placeholder}
								{...mentions.comboboxProps}
								onChange={(event) => {
									setValue(event.target.value);
									mentions.track(event.target);
								}}
								onBlur={mentions.close}
								onKeyDown={(event) => {
									if (mentions.handleKeyDown(event)) return;

									// Enter gửi, Shift+Enter xuống dòng; bỏ qua Enter chốt chữ của bộ gõ tiếng Việt
									if (
										event.key === "Enter" &&
										!event.shiftKey &&
										!event.nativeEvent.isComposing
									) {
										event.preventDefault();
										void submit();
									}

									if (event.key === "Escape" && onCancel) {
										event.preventDefault();
										onCancel();
									}
								}}
								className={cn(
									"relative block max-h-48 min-h-7 w-full resize-none overflow-y-auto break-words bg-transparent py-0.5 text-[13.5px] leading-6 outline-none placeholder:text-faint",
									mentions.fieldClassName,
								)}
							/>
						</div>
					</PopoverAnchor>

					<PopoverContent
						side='bottom'
						align='start'
						sideOffset={4}
						collisionPadding={12}
						onOpenAutoFocus={(event) => event.preventDefault()}
						onCloseAutoFocus={(event) => event.preventDefault()}
						className='w-72 border-0 bg-transparent p-0 shadow-none [&>ul]:static [&>ul]:mt-0'
					>
						{mentions.menu}
					</PopoverContent>
				</Popover>

				{onCancel && (
					<button
						type='button'
						onClick={onCancel}
						className='mb-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground'
					>
						{t("cancel")}
					</button>
				)}

				<button
					type='button'
					aria-label={submitLabel}
					disabled={!body || pending}
					onClick={() => void submit()}
					className='flex size-6.5 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors disabled:bg-muted disabled:text-muted-foreground'
				>
					<ArrowUp className='size-3.5' />
				</button>
			</div>
		</div>
	);
}
