"use client";

import {
	useLayoutEffect,
	useRef,
	useState,
	type ChangeEvent,
	type ClipboardEvent,
	type KeyboardEvent,
	type RefObject,
} from "react";

import { mentionToken } from "@/entities/comment/lib/mention-text";
import type {
	BlockColor,
	BlockColorKey,
} from "@/entities/page-block/lib/block-colors";
import {
	decodeInline,
	decodePastedText,
	diffTyping,
	encodeInline,
	formatTypedMark,
	getLinkRange,
	getRunsText,
	getSharedStyle,
	getShortcutMark,
	getTypingStyle,
	type InlineMark,
	type InlineRun,
	type InlineStyle,
	isStyled,
	replaceRuns,
	setStyle,
	sliceRuns,
} from "@/entities/page-block/lib/inline-runs";
import { hasInlineMarks } from "@/entities/page-block/lib/parse-inline-marks";
import { ReadOnlyRichText } from "@/entities/page-block/ui/read-only-block-content";
import { useMentionMenu, useMentionNames } from "@/features/mention-picker";
import { cn } from "@/shared/lib/utils";
import { InlineLayer } from "@/widgets/page-block-renderer/ui/inline-layer";
import { InlineToolbar } from "@/widgets/page-block-renderer/ui/inline-toolbar";

export type InlineField = HTMLTextAreaElement | HTMLInputElement;

export interface InlineSelection {
	start: number;
	end: number;
}

interface Snapshot extends InlineSelection {
	value: string;
}

const CLIPBOARD_TYPE = "application/x-taskmanly-inline";
const HISTORY_LIMIT = 100;
const TYPING_PAUSE_MS = 500;
const RETYPE_MS = 150;

const selectionOf = (field: InlineField): InlineSelection => ({
	start: field.selectionStart ?? field.value.length,
	end: field.selectionEnd ?? field.value.length,
});

export function useInlineMarks({
	pageId,
	enabled,
	fieldRef,
	value,
	setValue,
	className,
	singleLine = false,
}: {
	pageId: string;
	enabled: boolean;
	fieldRef: RefObject<InlineField | null>;
	value: string;
	setValue: (value: string) => void;
	className?: string;
	singleLine?: boolean;
}) {
	const [focused, setFocused] = useState(false);
	const [held, setHeld] = useState<
		(InlineSelection & { label: string; for: "link" | "color" }) | null
	>(null);
	const layerRef = useRef<HTMLDivElement>(null);
	const nextSelectionRef = useRef<InlineSelection | null>(null);
	const typingStyleRef = useRef<{
		at: number;
		style: InlineStyle;
		until: number;
	} | null>(null);
	const historyRef = useRef<{
		past: Snapshot[];
		future: Snapshot[];
		value: string;
		typedAt: number;
	}>({ past: [], future: [], value, typedAt: 0 });

	const { workspaceId, names, pageTitles, remember } = useMentionNames({
		pageId,
		enabled,
		storedText: value,
	});
	const runs = decodeInline(value, names);
	const text = getRunsText(runs);
	const showPreview = !focused && hasInlineMarks(value);
	const hasLayer = !showPreview && runs.some(isStyled);

	useLayoutEffect(() => {
		const field = fieldRef.current;
		const selection = nextSelectionRef.current;
		if (!field) return;

		if (selection) {
			nextSelectionRef.current = null;
			field.setSelectionRange(selection.start, selection.end);
		}
		if (layerRef.current) layerRef.current.scrollLeft = field.scrollLeft;
	});

	const record = (before: Snapshot, next: InlineRun[], isTyping: boolean) => {
		const history = historyRef.current;
		const now = performance.now();
		const isKnown = history.value === before.value;
		const past = isKnown ? history.past : [];
		const joinsLast =
			isKnown && isTyping && now - history.typedAt < TYPING_PAUSE_MS;
		const nextValue = encodeInline(next);

		historyRef.current = {
			past: joinsLast ? past : [...past, before].slice(-HISTORY_LIMIT),
			future: [],
			value: nextValue,
			typedAt: isTyping ? now : 0,
		};
		return nextValue;
	};

	const apply = (
		next: InlineRun[],
		before: InlineSelection,
		after: InlineSelection,
	) => {
		typingStyleRef.current = null;
		nextSelectionRef.current = after;
		setValue(record({ value, ...before }, next, false));
	};

	const travel = (from: "past" | "future") => {
		const field = fieldRef.current;
		const history = historyRef.current;
		const target = history.value === value ? history[from].at(-1) : undefined;
		if (!field || !target) return;

		const current = { value, ...selectionOf(field) };
		const isUndo = from === "past";
		historyRef.current = {
			past: isUndo ? history.past.slice(0, -1) : [...history.past, current],
			future: isUndo ? [...history.future, current] : history.future.slice(0, -1),
			value: target.value,
			typedAt: 0,
		};
		typingStyleRef.current = null;
		nextSelectionRef.current = { start: target.start, end: target.end };
		setValue(target.value);
	};

	const menu = useMentionMenu({
		pageId,
		workspaceId,
		enabled,
		onPick: (mention, { start, end }, suggestion) => {
			const style = getTypingStyle(runs, start, end);
			const caret = start + mention.name.length + 2;

			remember(suggestion);
			apply(
				replaceRuns(runs, start, end, [
					{
						text: `@${mention.name}`,
						style: { ...style, mention: mentionToken(mention) },
					},
					{ text: " ", style },
				]),
				{ start: end, end },
				{ start: caret, end: caret },
			);
		},
	});

	const change = (event: ChangeEvent<InlineField>): InlineRun[] => {
		const field = event.target;
		const { isComposing } = event.nativeEvent as InputEvent;
		const caret = selectionOf(field).start;
		const { from, to, inserted } = diffTyping(text, field.value, caret);
		const now = performance.now();
		const pending = typingStyleRef.current;
		const usesPending =
			pending !== null && from === to && pending.at === from && now < pending.until;
		const style = usesPending ? pending.style : getTypingStyle(runs, from, to);
		const typed = replaceRuns(runs, from, to, [{ text: inserted, style }]);
		const isTyping = isComposing || (inserted.length <= 1 && to - from <= 1);
		const typedValue = record({ value, start: to, end: to }, typed, isTyping);

		menu.track(field);
		typingStyleRef.current = inserted
			? null
			: { at: from, style, until: now + RETYPE_MS };

		const formatted =
			inserted.length === 1 && !isComposing
				? formatTypedMark(typed, caret)
				: null;
		if (!formatted) {
			setValue(typedValue);
			return typed;
		}

		typingStyleRef.current = { at: formatted.caret, style, until: Infinity };
		nextSelectionRef.current = { start: formatted.caret, end: formatted.caret };
		setValue(
			record(
				{ value: typedValue, start: caret, end: caret },
				formatted.runs,
				false,
			),
		);
		return formatted.runs;
	};

	const toggleMark = (mark: InlineMark, selection: InlineSelection) => {
		const { start, end } = selection;
		if (start === end) {
			const pending = typingStyleRef.current;
			const style =
				pending?.at === start && performance.now() < pending.until
					? pending.style
					: getTypingStyle(runs, start);
			typingStyleRef.current = {
				at: start,
				style: { ...style, [mark]: style[mark] ? undefined : true },
				until: Infinity,
			};
			return;
		}

		const isActive = getSharedStyle(runs, start, end)[mark];
		apply(
			setStyle(runs, start, end, { [mark]: isActive ? undefined : true }),
			selection,
			selection,
		);
	};

	const openLink = (selection: InlineSelection) => {
		const { start, end } =
			getLinkRange(runs, selection.start, selection.end) ?? selection;
		setHeld({ start, end, label: text.slice(start, end), for: "link" });
	};

	const releaseSelection = () => {
		if (!held) return;

		fieldRef.current?.focus();
		nextSelectionRef.current = held;
		setHeld(null);
	};

	const isHeldTextUnchanged = () =>
		held !== null && text.slice(held.start, held.end) === held.label;

	const saveLink = (href: string | null) => {
		releaseSelection();
		if (!held || !isHeldTextUnchanged()) return;

		const { start, end } = held;
		if (start < end) {
			apply(
				setStyle(runs, start, end, { link: href ?? undefined }),
				held,
				held,
			);
		} else if (href) {
			const caret = start + href.length;
			apply(
				replaceRuns(runs, start, start, [
					{ text: href, style: getTypingStyle(runs, start) },
				]),
				held,
				{ start: caret, end: caret },
			);
		}
	};

	const saveColor = (
		selection: InlineSelection,
		key: BlockColorKey,
		color: BlockColor | null,
	) => {
		releaseSelection();
		if (held && !isHeldTextUnchanged()) return;

		apply(
			setStyle(runs, selection.start, selection.end, {
				[key]: color ?? undefined,
			}),
			selection,
			selection,
		);
	};

	const handleKeyDown = (event: KeyboardEvent<InlineField>): boolean => {
		if (menu.handleKeyDown(event)) return true;
		if (event.nativeEvent.isComposing) return false;

		const key = event.key.toLowerCase();
		const isCommand = (event.ctrlKey || event.metaKey) && !event.altKey;
		if (isCommand && (key === "z" || (key === "y" && !event.shiftKey))) {
			event.preventDefault();
			travel(key === "z" && !event.shiftKey ? "past" : "future");
			return true;
		}

		const mark = getShortcutMark(event);
		if (!mark) return false;

		event.preventDefault();
		event.stopPropagation();
		const selection = selectionOf(event.currentTarget);
		if (mark === "link") openLink(selection);
		else toggleMark(mark, selection);
		return true;
	};

	const handleCopy = (event: ClipboardEvent<InlineField>) => {
		const selection = selectionOf(event.currentTarget);
		const copied = sliceRuns(runs, selection.start, selection.end);
		if (!copied.some(isStyled)) return;

		event.preventDefault();
		event.clipboardData.setData("text/plain", getRunsText(copied));
		event.clipboardData.setData(CLIPBOARD_TYPE, encodeInline(copied));
		if (event.type === "cut") {
			apply(
				replaceRuns(runs, selection.start, selection.end, []),
				selection,
				{ start: selection.start, end: selection.start },
			);
		}
	};

	const handlePaste = (event: ClipboardEvent<InlineField>) => {
		const selection = selectionOf(event.currentTarget);
		const typingStyle = getTypingStyle(runs, selection.start, selection.end);
		const oneLine = (source: string) =>
			source.replace(/\r\n?|\n/g, singleLine ? " " : "\n");
		const formatted = event.clipboardData.getData(CLIPBOARD_TYPE);
		const pasted = formatted
			? decodeInline(oneLine(formatted), names)
			: decodePastedText(oneLine(event.clipboardData.getData("text/plain")));
		if (typingStyle.code || !pasted.some(isStyled)) return;

		event.preventDefault();
		const caret = selection.start + getRunsText(pasted).length;
		apply(
			replaceRuns(runs, selection.start, selection.end, pasted),
			selection,
			{ start: caret, end: caret },
		);
	};

	const handleBlur = (): boolean => {
		menu.close();
		if (held) return false;
		setFocused(false);
		return true;
	};

	return {
		text,
		change,
		handleKeyDown,
		handleBlur,
		slice: (from: number, to?: number) => encodeInline(sliceRuns(runs, from, to)),
		without: (from: number, to: number) =>
			encodeInline(replaceRuns(runs, from, to, [])),
		fieldProps: {
			...menu.comboboxProps,
			value: text,
			onFocus: () => setFocused(true),
			onCopy: handleCopy,
			onCut: handleCopy,
			onPaste: handlePaste,
			onScroll: () => {
				if (layerRef.current && fieldRef.current) {
					layerRef.current.scrollLeft = fieldRef.current.scrollLeft;
				}
			},
		},
		fieldClassName: showPreview
			? "pointer-events-none absolute inset-0 opacity-0"
			: hasLayer
				? "relative text-transparent caret-foreground dark:text-transparent"
				: undefined,
		layer: hasLayer ? (
			<InlineLayer
				ref={layerRef}
				runs={runs}
				className={cn(className, singleLine && "whitespace-pre")}
			/>
		) : null,
		overlay: (
			<>
				{focused && (
					<InlineToolbar
						fieldRef={fieldRef}
						runs={runs}
						linkTarget={held?.for === "link" ? held : null}
						colorTarget={held?.for === "color" ? held : null}
						onToggle={toggleMark}
						onColor={saveColor}
						onHoldColor={({ start, end }) =>
							setHeld({ start, end, label: text.slice(start, end), for: "color" })
						}
						onOpenLink={openLink}
						onRelease={releaseSelection}
						onSaveLink={saveLink}
					/>
				)}
				{showPreview && (
					<div
						className={cn(
							"min-h-6 cursor-text whitespace-pre-wrap break-words",
							className,
						)}
						onMouseDown={(event) => {
							if ((event.target as HTMLElement).closest("a")) return;
							event.preventDefault();
							setFocused(true);
							nextSelectionRef.current = { start: text.length, end: text.length };
							fieldRef.current?.focus();
						}}
					>
						<ReadOnlyRichText text={value} pageTitles={pageTitles} />
					</div>
				)}
				{menu.menu}
			</>
		),
	};
}
