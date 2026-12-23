"use client";

import { useLayoutEffect, useRef, useState } from "react";

import {
	displayToTokens,
	markDisplayMentions,
	type MentionRef,
	mentionOrdinalAt,
	pageMentionsToDisplay,
	storedMentionsInOrder,
	tokensToDisplay,
} from "@/entities/comment/lib/mention-text";
import { cn } from "@/shared/lib/utils";
import { type TextField, useMentionMenu } from "./use-mention-menu";
import { useMentionNames } from "./use-mention-names";

interface UseBlockMentionsOptions {
	pageId: string;
	enabled: boolean;
	storedText: string;
	value: string;
	setValue: (value: string) => void;
}

interface PickedMention {
	mention: MentionRef;
	ordinal: number;
}

function withPicked(stored: MentionRef[], picked: PickedMention[]): MentionRef[] {
	return picked.reduce((list, { mention, ordinal }) => {
		const sameName = list.flatMap((item, index) =>
			item.name === mention.name ? [index] : [],
		);
		const at = sameName[ordinal] ?? list.length;

		return [...list.slice(0, at), mention, ...list.slice(at)];
	}, stored);
}

export function useBlockMentions({
	pageId,
	enabled,
	storedText,
	value,
	setValue,
}: UseBlockMentionsOptions) {
	const textareaRef = useRef<TextField | null>(null);
	const pendingCaretRef = useRef<number | null>(null);
	const [picked, setPicked] = useState<{
		storedText: string;
		items: PickedMention[];
	}>({ storedText, items: [] });
	const unsavedPicks = picked.storedText === storedText ? picked.items : [];

	useLayoutEffect(() => {
		const caret = pendingCaretRef.current;
		if (caret === null) return;

		pendingCaretRef.current = null;
		textareaRef.current?.focus();
		textareaRef.current?.setSelectionRange(caret, caret);
	}, [value]);

	const { workspaceId, pageTitles, databaseNames, remember } = useMentionNames({
		pageId,
		enabled,
		storedText,
	});

	const userDisplay = tokensToDisplay(storedText);
	const pageDisplay = pageMentionsToDisplay(
		userDisplay.text,
		pageTitles ?? {},
		databaseNames ?? {},
	);
	const known = withPicked(
		storedMentionsInOrder(storedText, pageTitles ?? {}, databaseNames ?? {}),
		unsavedPicks,
	);

	if (pageDisplay.text !== userDisplay.text && value === userDisplay.text) {
		setValue(pageDisplay.text);
	}

	const { track: trackQuery, ...menu } = useMentionMenu({
		pageId,
		workspaceId,
		enabled,
		onPick: (mention, { start, end }, suggestion) => {
			const inserted = `@${mention.name} `;

			remember(suggestion);
			setPicked((current) => ({
				storedText,
				items: [
					...(current.storedText === storedText ? current.items : []),
					{ mention, ordinal: mentionOrdinalAt(value, start, mention.name) },
				],
			}));
			pendingCaretRef.current = start + inserted.length;
			setValue(value.slice(0, start) + inserted + value.slice(end));
		},
	});

	const toStored = (display: string) => displayToTokens(display, known);

	const marked = enabled ? markDisplayMentions(value, known) : [];
	const hasMarked = marked.some((part) => part.mention);

	const highlight = (className: string, visible: boolean) =>
		visible && hasMarked ? (
			<div
				aria-hidden='true'
				className={cn(
					"pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words",
					className,
				)}
			>
				{marked.map((part, index) =>
					part.mention ? (
						<span key={index} className='rounded-sm bg-accent-soft text-ring'>
							{part.text}
						</span>
					) : (
						part.text
					),
				)}
				{"​"}
			</div>
		) : null;

	const track = (field: TextField) => {
		textareaRef.current = field;
		trackQuery(field);
	};

	return {
		...menu,
		toStored,
		highlight,
		fieldClassName: hasMarked ? "text-transparent caret-foreground" : undefined,
		track,
	};
}
