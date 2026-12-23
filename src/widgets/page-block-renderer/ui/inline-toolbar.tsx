"use client";

import { Bold, Code, Italic, Link, Palette, Strikethrough } from "lucide-react";
import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import {
	type BlockColor,
	type BlockColorKey,
	getInlineColorStyle,
} from "@/entities/page-block/lib/block-colors";
import {
	getSharedStyle,
	type InlineMark,
	type InlineRun,
} from "@/entities/page-block/lib/inline-runs";
import { Button } from "@/shared/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/shared/ui/popover";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/shared/ui/tooltip";
import {
	BLOCK_COLOR_OPTIONS,
	BlockColorOptions,
	useBlockColorLabel,
} from "@/widgets/page-block-editor/ui/block-color-menu";
import type {
	InlineField,
	InlineSelection,
} from "@/widgets/page-block-renderer/model/use-inline-marks";
import { InlineLinkForm } from "./inline-link-form";

const ACTIONS: { mark: InlineMark; icon: typeof Bold; shortcut: string }[] = [
	{ mark: "bold", icon: Bold, shortcut: "Ctrl+B" },
	{ mark: "italic", icon: Italic, shortcut: "Ctrl+I" },
	{ mark: "strike", icon: Strikethrough, shortcut: "Ctrl+Shift+S" },
	{ mark: "code", icon: Code, shortcut: "Ctrl+E" },
];

const LINK_SHORTCUT = "Ctrl+K";
const COLOR_SHORTCUT = "Ctrl+Shift+H";
const BUTTON_CLASS =
	"size-7 aria-pressed:bg-primary/15 aria-pressed:text-primary aria-pressed:hover:bg-primary/25";

export function InlineToolbar({
	fieldRef,
	runs,
	linkTarget,
	colorTarget,
	onToggle,
	onColor,
	onHoldColor,
	onOpenLink,
	onRelease,
	onSaveLink,
}: {
	fieldRef: RefObject<InlineField | null>;
	runs: InlineRun[];
	linkTarget: InlineSelection | null;
	colorTarget: InlineSelection | null;
	onToggle: (mark: InlineMark, selection: InlineSelection) => void;
	onColor: (
		selection: InlineSelection,
		key: BlockColorKey,
		color: BlockColor | null,
	) => void;
	onHoldColor: (selection: InlineSelection) => void;
	onOpenLink: (selection: InlineSelection) => void;
	onRelease: () => void;
	onSaveLink: (href: string | null) => void;
}) {
	const t = useTranslations("blocks.inlineToolbar");
	const [selection, setSelection] = useState<InlineSelection | null>(null);
	const [colorsOpen, setColorsOpen] = useState(false);
	const customInputsRef = useRef<
		Partial<Record<BlockColorKey, HTMLInputElement | null>>
	>({});
	const { groupLabel, colorLabel } = useBlockColorLabel();
	const [activeIndex, setActiveIndex] = useState(0);
	const activeOption = BLOCK_COLOR_OPTIONS[activeIndex];
	const target = linkTarget ?? colorTarget ?? selection;
	const showColors = colorsOpen || colorTarget !== null;
	const style = target ? getSharedStyle(runs, target.start, target.end) : {};

	useEffect(() => {
		const field = fieldRef.current;
		if (!field) return;

		const update = () => {
			const start = field.selectionStart ?? 0;
			const end = field.selectionEnd ?? 0;
			const hasSelection =
				document.activeElement === field && !field.readOnly && start !== end;
			setSelection(hasSelection ? { start, end } : null);
			if (!hasSelection) setColorsOpen(false);
		};

		document.addEventListener("selectionchange", update);
		field.addEventListener("select", update);
		return () => {
			document.removeEventListener("selectionchange", update);
			field.removeEventListener("select", update);
		};
	}, [fieldRef]);

	const openColors = () => {
		setActiveIndex(0);
		setColorsOpen(true);
	};

	const closeColors = () => {
		setColorsOpen(false);
		onRelease();
	};

	const applyColor = (key: BlockColorKey, color: BlockColor | null) => {
		setColorsOpen(false);
		if (target) onColor(target, key, color);
	};

	const handleKey = (event: KeyboardEvent): boolean => {
		if (!selection || event.isComposing) return false;

		if (!colorsOpen) {
			if (event.key === "Escape") setSelection(null);
			const isColorShortcut =
				(event.ctrlKey || event.metaKey) &&
				event.shiftKey &&
				event.key.toLowerCase() === "h";
			if (isColorShortcut) openColors();
			return isColorShortcut;
		}

		switch (event.key) {
			case "ArrowDown":
			case "ArrowUp": {
				const step = event.key === "ArrowDown" ? 1 : -1;
				const total = BLOCK_COLOR_OPTIONS.length;
				setActiveIndex((index) => (index + step + total) % total);
				return true;
			}
			case "Enter":
				applyColor(activeOption.key, activeOption.color);
				return true;
			case "Tab":
				flushSync(() => onHoldColor(selection));
				customInputsRef.current[activeOption.key]?.focus();
				return true;
			case "Escape":
				setColorsOpen(false);
				return true;
			default:
				return false;
		}
	};

	useEffect(() => {
		const field = fieldRef.current;
		if (!field) return;

		const listener = (event: Event) => {
			if (!handleKey(event as KeyboardEvent)) return;
			event.preventDefault();
			event.stopPropagation();
		};
		field.addEventListener("keydown", listener);
		return () => field.removeEventListener("keydown", listener);
	});

	return (
		<span>
			{target && (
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
										className={BUTTON_CLASS}
										aria-label={t(mark)}
										aria-pressed={Boolean(style[mark])}
										onClick={() => onToggle(mark, target)}
									>
										<Icon className='size-4' />
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									{t(mark)} ({shortcut})
								</TooltipContent>
							</Tooltip>
						))}
						<Popover
							open={linkTarget !== null}
							onOpenChange={(open) => (open ? onOpenLink(target) : onRelease())}
						>
							<Tooltip>
								<TooltipTrigger asChild>
									<PopoverTrigger asChild>
										<Button
											type='button'
											variant='ghost'
											size='icon'
											className={BUTTON_CLASS}
											aria-label={t("link")}
											aria-pressed={Boolean(style.link)}
										>
											<Link className='size-4' />
										</Button>
									</PopoverTrigger>
								</TooltipTrigger>
								<TooltipContent>
									{t("link")} ({LINK_SHORTCUT})
								</TooltipContent>
							</Tooltip>
							<PopoverContent
								side='bottom'
								align='start'
								className='w-72 p-3'
								onMouseDown={(event) => event.stopPropagation()}
								onKeyDown={(event) => event.stopPropagation()}
								onCloseAutoFocus={(event) => event.preventDefault()}
							>
								<InlineLinkForm href={style.link} onSave={onSaveLink} />
							</PopoverContent>
						</Popover>
						<Popover
							open={showColors}
							onOpenChange={(open) => (open ? openColors() : closeColors())}
						>
							<Tooltip>
								<TooltipTrigger asChild>
									<PopoverTrigger asChild>
										<Button
											type='button'
											variant='ghost'
											size='icon'
											className='size-7'
											style={getInlineColorStyle(style)}
											aria-label={t("color")}
										>
											<Palette className='size-4' />
										</Button>
									</PopoverTrigger>
								</TooltipTrigger>
								<TooltipContent>
									{t("color")} ({COLOR_SHORTCUT})
								</TooltipContent>
							</Tooltip>
							<PopoverContent
								side='bottom'
								align='start'
								className='w-56 p-0'
								onOpenAutoFocus={(event) => event.preventDefault()}
								onCloseAutoFocus={(event) => event.preventDefault()}
								onKeyDown={(event) => event.stopPropagation()}
								onEscapeKeyDown={(event) => {
									event.preventDefault();
									if (colorTarget) closeColors();
								}}
							>
								<BlockColorOptions
									activeIndex={activeIndex}
									customInputRef={(key, input) => {
										customInputsRef.current[key] = input;
									}}
									onCustomPress={() => onHoldColor(target)}
									getCurrent={(key) => style[key] ?? null}
									onSelect={applyColor}
								/>
							</PopoverContent>
						</Popover>
						<span role='status' className='sr-only'>
							{colorsOpen &&
								`${groupLabel(activeOption.key)}: ${colorLabel(activeOption.color)}`}
						</span>
					</span>
				</TooltipProvider>
			)}
		</span>
	);
}
