"use client";

import { useTranslations } from "next-intl";
import { Database, FileText } from "lucide-react";
import {
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type KeyboardEvent,
} from "react";

import {
	displayToTokens,
	findDatabaseMentionIds,
	findMentionQuery,
	findPageMentionIds,
	markDisplayMentions,
	type MentionRef,
	mentionOrdinalAt,
	pageMentionsToDisplay,
	storedMentionsInOrder,
	tokensToDisplay,
} from "@/entities/comment/lib/mention-text";
import { useMentionCandidates } from "@/entities/comment/model/comment.queries";
import type { MentionCandidate } from "@/entities/comment/model/comment.types";
import {
	useDatabaseMentionTitles,
	usePage,
	usePageMentionTitles,
	usePageSearch,
	useWorkspaceDatabases,
} from "@/entities/page/model/page.queries";
import type {
	DatabaseMentionTitle,
	PageMentionTitle,
	PageSearchResult,
	WorkspaceDatabase,
} from "@/entities/page/model/page.types";
import { useDebounce } from "@/shared/hooks/use-debounce";
import { cn } from "@/shared/lib/utils";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";

interface UseBlockMentionsOptions {
	pageId: string;
	enabled: boolean;
	storedText: string;
	value: string;
	setValue: (value: string) => void;
}

type TextField = HTMLTextAreaElement | HTMLInputElement;

interface MentionQuery {
	start: number;
	end: number;
	search: string;
}

type Suggestion =
	| { kind: "user"; id: string; user: MentionCandidate }
	| { kind: "page"; id: string; page: PageSearchResult }
	| { kind: "database"; id: string; database: WorkspaceDatabase };

const GROUP_LIMIT = 5;

function foldForSearch(text: string): string {
	return text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.toLowerCase();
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
	const t = useTranslations("mention");
	const textareaRef = useRef<TextField | null>(null);
	const pendingCaretRef = useRef<number | null>(null);
	const [query, setQuery] = useState<MentionQuery | null>(null);
	const [activeIndex, setActiveIndex] = useState(0);
	const [picked, setPicked] = useState<{
		storedText: string;
		items: PickedMention[];
	}>({ storedText, items: [] });
	const unsavedPicks = picked.storedText === storedText ? picked.items : [];
	const [pickedPages, setPickedPages] = useState<
		Record<string, PageMentionTitle>
	>({});
	const [pickedDatabases, setPickedDatabases] = useState<
		Record<string, DatabaseMentionTitle>
	>({});
	const listboxId = useId();

	useLayoutEffect(() => {
		const caret = pendingCaretRef.current;
		if (caret === null) return;

		pendingCaretRef.current = null;
		textareaRef.current?.focus();
		textareaRef.current?.setSelectionRange(caret, caret);
	}, [value]);

	const { data: page } = usePage(pageId, enabled);
	const workspaceId = page?.workspace_id;
	const { data: storedTitles } = usePageMentionTitles(
		workspaceId,
		findPageMentionIds(storedText),
		enabled,
	);
	const pageTitles = enabled ? { ...pickedPages, ...storedTitles } : undefined;
	const { data: storedDatabaseNames } = useDatabaseMentionTitles(
		workspaceId,
		findDatabaseMentionIds(storedText),
		enabled,
	);
	const databaseNames = enabled
		? { ...pickedDatabases, ...storedDatabaseNames }
		: undefined;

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

	const search = useDebounce(query?.search ?? "", 200);
	const open = enabled && query !== null;
	const { data: candidates = [] } = useMentionCandidates(pageId, search, open);
	const { data: pages = [] } = usePageSearch(workspaceId, search, open);
	const { data: databases = [] } = useWorkspaceDatabases(workspaceId, open);
	const foldedSearch = foldForSearch(search);

	const suggestions: Suggestion[] = query
		? [
				...candidates
					.slice(0, GROUP_LIMIT)
					.map((user) => ({ kind: "user" as const, id: user.id, user })),
				...pages
					.filter((result) => result.pageId !== pageId)
					.slice(0, GROUP_LIMIT)
					.map((result) => ({
						kind: "page" as const,
						id: result.pageId,
						page: result,
					})),
				...databases
					.filter((database) =>
						foldForSearch(database.name).includes(foldedSearch),
					)
					.slice(0, GROUP_LIMIT)
					.map((database) => ({
						kind: "database" as const,
						id: database.id,
						database,
					})),
			]
		: [];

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

	const close = () => setQuery(null);

	const track = (textarea: TextField) => {
		textareaRef.current = textarea;

		if (!enabled) return;

		const caret = textarea.selectionStart ?? textarea.value.length;
		const found = findMentionQuery(textarea.value, caret);

		setQuery(found ? { ...found, end: caret } : null);
		setActiveIndex(0);
	};

	const pick = (suggestion: Suggestion) => {
		if (!query) return;

		const mention: MentionRef =
			suggestion.kind === "user"
				? { id: suggestion.id, name: suggestion.user.username }
				: suggestion.kind === "page"
					? {
							id: suggestion.id,
							name: suggestion.page.title || t("untitled"),
							kind: "page",
						}
					: {
							id: suggestion.id,
							name: suggestion.database.name || t("untitled"),
							kind: "database",
						};
		const inserted = `@${mention.name} `;
		const next = value.slice(0, query.start) + inserted + value.slice(query.end);
		const caret = query.start + inserted.length;

		if (suggestion.kind === "page") {
			setPickedPages((current) => ({
				...current,
				[suggestion.id]: {
					pageId: suggestion.id,
					title: suggestion.page.title,
					icon: suggestion.page.icon,
				},
			}));
		}
		if (suggestion.kind === "database") {
			setPickedDatabases((current) => ({
				...current,
				[suggestion.id]: {
					databaseId: suggestion.id,
					name: suggestion.database.name,
					pageId: suggestion.database.pageId,
				},
			}));
		}
		setPicked((current) => ({
			storedText,
			items: [
				...(current.storedText === storedText ? current.items : []),
				{ mention, ordinal: mentionOrdinalAt(value, query.start, mention.name) },
			],
		}));
		pendingCaretRef.current = caret;
		setValue(next);
		setQuery(null);
	};

	const handleKeyDown = (event: KeyboardEvent<TextField>) => {
		if (suggestions.length === 0 || event.nativeEvent.isComposing) {
			return false;
		}

		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const step = event.key === "ArrowDown" ? 1 : -1;
			setActiveIndex(
				(index) => (index + step + suggestions.length) % suggestions.length,
			);
			return true;
		}

		if (event.key === "Enter" || event.key === "Tab") {
			event.preventDefault();
			pick(suggestions[activeIndex] ?? suggestions[0]);
			return true;
		}

		if (event.key === "Escape") {
			event.preventDefault();
			close();
			return true;
		}

		return false;
	};

	const renderOption = (suggestion: Suggestion, index: number) => (
		<li
			key={`${suggestion.kind}-${suggestion.id}`}
			role='option'
			aria-selected={index === activeIndex}
			onMouseDown={(event) => {
				event.preventDefault();
				pick(suggestion);
			}}
			onMouseEnter={() => setActiveIndex(index)}
			className={cn(
				"flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm",
				index === activeIndex && "bg-accent text-accent-foreground",
			)}
		>
			{suggestion.kind === "user" ? (
				<>
					<Avatar className='size-5 shrink-0'>
						<AvatarFallback className='bg-ring text-[9px] font-semibold text-white'>
							{suggestion.user.username.charAt(0).toUpperCase()}
						</AvatarFallback>
					</Avatar>
					<span className='max-w-[65%] shrink-0 truncate'>
						{suggestion.user.username}
					</span>
					<span className='min-w-0 flex-1 truncate text-right text-xs text-muted-foreground'>
						{suggestion.user.email}
					</span>
				</>
			) : suggestion.kind === "database" ? (
				<>
					<span className='flex size-5 shrink-0 items-center justify-center text-muted-foreground'>
						<Database className='size-4' />
					</span>
					<span className='min-w-0 flex-1 truncate'>
						{suggestion.database.name || t("untitled")}
					</span>
				</>
			) : (
				<>
					<span className='flex size-5 shrink-0 items-center justify-center text-muted-foreground'>
						{suggestion.page.icon ?? <FileText className='size-4' />}
					</span>
					<span className='min-w-0 flex-1 truncate'>
						{suggestion.page.title || t("untitled")}
					</span>
				</>
			)}
		</li>
	);

	const firstPageIndex = suggestions.findIndex((item) => item.kind === "page");
	const firstDatabaseIndex = suggestions.findIndex(
		(item) => item.kind === "database",
	);

	return {
		toStored,
		pageTitles,
		highlight,
		fieldClassName: hasMarked ? "text-transparent caret-foreground" : undefined,
		track,
		close,
		handleKeyDown,
		comboboxProps: enabled
			? {
					role: "combobox" as const,
					"aria-expanded": suggestions.length > 0,
					"aria-controls": listboxId,
					"aria-autocomplete": "list" as const,
				}
			: {},
		menu:
			suggestions.length > 0 ? (
				<ul
					id={listboxId}
					role='listbox'
					aria-label={t("label")}
					className='absolute left-0 top-full z-50 mt-1 max-h-72 w-72 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md'
				>
					{suggestions.map((suggestion, index) => [
						index === 0 && suggestion.kind === "user" ? (
							<li
								key='people'
								role='presentation'
								className='px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground'
							>
								{t("people")}
							</li>
						) : null,
						index === firstPageIndex ? (
							<li
								key='pages'
								role='presentation'
								className='px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground'
							>
								{t("pages")}
							</li>
						) : null,
						index === firstDatabaseIndex ? (
							<li
								key='databases'
								role='presentation'
								className='px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground'
							>
								{t("databases")}
							</li>
						) : null,
						renderOption(suggestion, index),
					])}
				</ul>
			) : null,
	};
}
