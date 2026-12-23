"use client";

import { useTranslations } from "next-intl";
import { Database, FileText } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import {
	findMentionQuery,
	type MentionRef,
} from "@/entities/comment/lib/mention-text";
import { useMentionCandidates } from "@/entities/comment/model/comment.queries";
import type { MentionCandidate } from "@/entities/comment/model/comment.types";
import {
	usePageSearch,
	useWorkspaceDatabases,
} from "@/entities/page/model/page.queries";
import type {
	PageSearchResult,
	WorkspaceDatabase,
} from "@/entities/page/model/page.types";
import { useDebounce } from "@/shared/hooks/use-debounce";
import { cn } from "@/shared/lib/utils";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";

export type TextField = HTMLTextAreaElement | HTMLInputElement;

export interface MentionQuery {
	start: number;
	end: number;
	search: string;
}

export type MentionSuggestion =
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

interface UseMentionMenuOptions {
	pageId: string;
	workspaceId: string | undefined;
	enabled: boolean;
	onPick: (
		mention: MentionRef,
		range: MentionQuery,
		suggestion: MentionSuggestion,
	) => void;
}

export function useMentionMenu({
	pageId,
	workspaceId,
	enabled,
	onPick,
}: UseMentionMenuOptions) {
	const t = useTranslations("mention");
	const [query, setQuery] = useState<MentionQuery | null>(null);
	const [activeIndex, setActiveIndex] = useState(0);
	const listboxId = useId();

	const search = useDebounce(query?.search ?? "", 200);
	const open = enabled && query !== null;
	const { data: candidates = [] } = useMentionCandidates(pageId, search, open);
	const { data: pages = [] } = usePageSearch(workspaceId, search, open);
	const { data: databases = [] } = useWorkspaceDatabases(workspaceId, open);
	const foldedSearch = foldForSearch(search);

	const suggestions: MentionSuggestion[] = query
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

	const close = () => setQuery(null);

	const track = (field: TextField) => {
		if (!enabled) return;

		const caret = field.selectionStart ?? field.value.length;
		const found = findMentionQuery(field.value, caret);

		setQuery(found ? { ...found, end: caret } : null);
		setActiveIndex(0);
	};

	const pick = (suggestion: MentionSuggestion) => {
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
		onPick(mention, query, suggestion);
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

	const renderOption = (suggestion: MentionSuggestion, index: number) => (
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
