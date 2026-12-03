"use client";

import { Bold, Code, Italic, Link, Strikethrough } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
	toggleInlineMark,
	type InlineMark,
} from "@/entities/page-block/lib/toggle-inline-mark";
import { Button } from "@/shared/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/shared/ui/tooltip";

const ACTIONS: { mark: InlineMark; icon: typeof Bold; shortcut: string }[] = [
	{ mark: "bold", icon: Bold, shortcut: "Ctrl+B" },
	{ mark: "italic", icon: Italic, shortcut: "Ctrl+I" },
	{ mark: "strike", icon: Strikethrough, shortcut: "Ctrl+Shift+S" },
	{ mark: "code", icon: Code, shortcut: "Ctrl+E" },
	{ mark: "link", icon: Link, shortcut: "Ctrl+K" },
];

type Field = HTMLTextAreaElement | HTMLInputElement;

export function InlineToolbar({
	value,
	setValue,
}: {
	value: string;
	setValue: (value: string) => void;
}) {
	const t = useTranslations("blocks.inlineToolbar");
	const anchorRef = useRef<HTMLSpanElement>(null);
	const fieldRef = useRef<Field | null>(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const field =
			anchorRef.current?.parentElement?.querySelector<Field>(
				"textarea, input",
			);
		if (!field) return;
		fieldRef.current = field;

		const update = () =>
			setVisible(
				document.activeElement === field &&
					!field.readOnly &&
					field.selectionStart !== field.selectionEnd,
			);
		const hideOnEscape = (event: Event) => {
			if ((event as KeyboardEvent).key === "Escape") setVisible(false);
		};

		document.addEventListener("selectionchange", update);
		field.addEventListener("select", update);
		field.addEventListener("keydown", hideOnEscape);
		return () => {
			document.removeEventListener("selectionchange", update);
			field.removeEventListener("select", update);
			field.removeEventListener("keydown", hideOnEscape);
		};
	}, []);

	const apply = (mark: InlineMark) => {
		const field = fieldRef.current;
		if (!field) return;

		const edit = toggleInlineMark(
			value,
			field.selectionStart ?? 0,
			field.selectionEnd ?? 0,
			mark,
		);
		setValue(edit.value);
		requestAnimationFrame(() =>
			field.setSelectionRange(edit.selectionStart, edit.selectionEnd),
		);
	};

	return (
		<span ref={anchorRef}>
			{visible && (
				<TooltipProvider>
					<span
						role='toolbar'
						aria-label={t("label")}
						className='absolute bottom-full left-0 z-30 mb-1 flex gap-0.5 rounded-md border border-border bg-popover p-0.5 shadow-md'
						onMouseDown={(event) => event.preventDefault()}
					>
						{ACTIONS.map(({ mark, icon: Icon, shortcut }) => (
							<Tooltip key={mark}>
								<TooltipTrigger asChild>
									<Button
										type='button'
										variant='ghost'
										size='icon'
										className='size-7'
										aria-label={t(mark)}
										onClick={() => apply(mark)}
									>
										<Icon className='size-4' />
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									{t(mark)} ({shortcut})
								</TooltipContent>
							</Tooltip>
						))}
					</span>
				</TooltipProvider>
			)}
		</span>
	);
}
