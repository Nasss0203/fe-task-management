"use client";

import { ChevronDown, FileText, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { usePageSearch } from "@/entities/page/model/page.queries";
import type {
	PageSearchFilters,
	PageSearchResult,
} from "@/entities/page/model/page.types";
import { useTeamspaces } from "@/entities/teamspace/model/teamspace.queries";
import { useWorkspacePeople } from "@/entities/workspace-member/model/workspace-member.queries";
import { useDebounce } from "@/shared/hooks/use-debounce";
import { cn } from "@/shared/lib/utils";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/shared/ui/command";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/shared/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { usePageSearchDialog } from "../model/use-page-search-dialog";

function formatUpdated(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime())
		? ""
		: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function ResultIcon({ result }: { result: PageSearchResult }) {
	return result.icon ? (
		<span className='flex size-5 shrink-0 items-center justify-center text-base leading-none'>
			{result.icon}
		</span>
	) : (
		<FileText className='size-[15px] shrink-0 text-muted-foreground' />
	);
}

function isSearchShortcut(event: { key: string; metaKey: boolean; ctrlKey: boolean }) {
	return event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
}

interface FilterOption {
	value: string;
	label: string;
}

const EDITED_OPTIONS: FilterOption[] = [
	{ value: "1d", label: "Today" },
	{ value: "7d", label: "Last 7 days" },
	{ value: "30d", label: "Last 30 days" },
];

function SearchFilterMenu({
	label,
	anyLabel,
	value,
	options,
	onChange,
}: {
	label: string;
	anyLabel: string;
	value: string | undefined;
	options: FilterOption[];
	onChange: (value: string | undefined) => void;
}) {
	const selected = options.find((option) => option.value === value);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type='button'
					className={cn(
						"inline-flex h-7 max-w-[220px] items-center gap-1 rounded-md border px-2 text-xs transition-colors",
						selected
							? "border-primary/40 bg-primary/5 text-foreground"
							: "border-border text-muted-foreground hover:bg-muted",
					)}
				>
					<span className='truncate'>
						{selected ? `${label}: ${selected.label}` : label}
					</span>
					<ChevronDown className='size-3 shrink-0' />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align='start' className='max-h-64 w-56 overflow-y-auto'>
				<DropdownMenuRadioGroup
					value={value ?? ""}
					onValueChange={(next) => onChange(next || undefined)}
				>
					<DropdownMenuRadioItem value=''>{anyLabel}</DropdownMenuRadioItem>
					{options.map((option) => (
						<DropdownMenuRadioItem key={option.value} value={option.value}>
							<span className='truncate'>{option.label}</span>
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function PageSearchDialog({ workspaceId }: { workspaceId: string }) {
	const router = useRouter();
	const open = usePageSearchDialog((state) => state.open);
	const setOpen = usePageSearchDialog((state) => state.setOpen);
	const [query, setQuery] = useState("");
	const [filters, setFilters] = useState<PageSearchFilters>({});
	const debouncedQuery = useDebounce(query.trim(), 250);
	const hasFilters = Object.keys(filters).length > 0;

	const { data: results = [], isFetching, isError } = usePageSearch(
		workspaceId,
		debouncedQuery,
		open,
		filters,
	);
	const { data: people = [] } = useWorkspacePeople(workspaceId, open);
	const { data: teamspaces = [] } = useTeamspaces(workspaceId, open);

	const creatorOptions = people.map((person) => ({
		value: person.user_id,
		label: person.full_name || person.email,
	}));
	const teamspaceOptions = [
		{ value: "private", label: "Private" },
		...teamspaces.map((teamspace) => ({
			value: teamspace.id,
			label: teamspace.name,
		})),
	];

	const setFilter = <K extends keyof PageSearchFilters>(
		key: K,
		value: PageSearchFilters[K] | undefined,
	) => {
		setFilters((current) => {
			const next = { ...current };
			if (value === undefined) delete next[key];
			else next[key] = value;
			return next;
		});
	};

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (isSearchShortcut(event)) {
				event.preventDefault();
				const next = !usePageSearchDialog.getState().open;
				setOpen(next);
				if (!next) {
					setQuery("");
					setFilters({});
				}
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [setOpen]);

	const handleOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) {
			setQuery("");
			setFilters({});
		}
	};

	const openPage = (pageId: string) => {
		handleOpenChange(false);
		router.push(`/page/${pageId}`);
	};

	const isTyping = query.trim() !== debouncedQuery;
	const heading = debouncedQuery ? "Results" : "Recently edited";

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent
				showCloseButton={false}
				className='top-[20%] translate-y-0 gap-0 overflow-hidden rounded-[12px] border-border p-0 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.28)] sm:max-w-[600px]'
			>
				<DialogTitle className='sr-only'>Search pages</DialogTitle>
				<DialogDescription className='sr-only'>
					Search page titles and content in this workspace.
				</DialogDescription>
				<Command shouldFilter={false} className='rounded-none'>
					<div className='relative'>
						<CommandInput
							value={query}
							onValueChange={setQuery}
							placeholder='Search pages and content…'
							className='h-12 pr-10 text-[15px] placeholder:text-faint'
						/>
						{(isFetching || isTyping) && (
							<Loader2 className='absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground' />
						)}
					</div>
					<div
						className='flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2'
						onKeyDown={(event) => {
							if (!isSearchShortcut(event)) event.stopPropagation();
						}}
					>
						<SearchFilterMenu
							label='Created by'
							anyLabel='Anyone'
							value={filters.createdBy}
							options={creatorOptions}
							onChange={(value) => setFilter("createdBy", value)}
						/>
						<SearchFilterMenu
							label='Teamspace'
							anyLabel='All teamspaces'
							value={filters.teamspaceId}
							options={teamspaceOptions}
							onChange={(value) => setFilter("teamspaceId", value)}
						/>
						<SearchFilterMenu
							label='Edited'
							anyLabel='Any time'
							value={filters.editedWithin}
							options={EDITED_OPTIONS}
							onChange={(value) =>
								setFilter(
									"editedWithin",
									value as PageSearchFilters["editedWithin"],
								)
							}
						/>
						{hasFilters && (
							<button
								type='button'
								onClick={() => setFilters({})}
								className='h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground'
							>
								Clear
							</button>
						)}
					</div>
					<CommandList className='max-h-[min(60vh,420px)] p-1'>
						{isError ? (
							<div className='py-8 text-center text-sm text-muted-foreground'>
								Search is unavailable right now.
							</div>
						) : (
							!isFetching &&
							!isTyping && (
								<CommandEmpty>
									{debouncedQuery
										? `No pages match “${debouncedQuery}”.`
										: hasFilters
											? "No pages match these filters."
											: "No pages yet."}
								</CommandEmpty>
							)
						)}
						{results.length > 0 && (
							<CommandGroup heading={heading}>
								{results.map((result) => (
									<CommandItem
										key={result.pageId}
										value={result.pageId}
										onSelect={() => openPage(result.pageId)}
										className='items-start gap-2.5 px-2.5 py-2 data-[selected=true]:bg-muted'
									>
										<ResultIcon result={result} />
										<div className='min-w-0 flex-1'>
											<div className='truncate text-[13.5px]'>
												{result.title || "Untitled"}
											</div>
											{result.snippet && (
												<div className='line-clamp-2 text-xs text-muted-foreground'>
													{result.snippet}
												</div>
											)}
										</div>
										<span className='shrink-0 pt-0.5 text-[11px] text-muted-foreground'>
											{formatUpdated(result.updatedAt)}
										</span>
									</CommandItem>
								))}
							</CommandGroup>
						)}
					</CommandList>
					<div className='flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-xs text-faint'>
						<span>
							<kbd className='rounded border border-border bg-background px-1'>↑</kbd>{" "}
							<kbd className='rounded border border-border bg-background px-1'>↓</kbd> to navigate ·{" "}
							<kbd className='rounded border border-border bg-background px-1'>Enter</kbd> to open
						</span>
						<span>
							<kbd className='rounded border border-border bg-background px-1'>Ctrl</kbd> +{" "}
							<kbd className='rounded border border-border bg-background px-1'>K</kbd>
						</span>
					</div>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
