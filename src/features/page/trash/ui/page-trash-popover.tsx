"use client";

import { useLocale, useTranslations } from "next-intl";
import {
	ChevronDown,
	Database,
	FileText,
	RotateCcw,
	Search,
	Trash2,
	TriangleAlert,
	Users,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";

import {
	useDeleteDatabasePermanently,
	useDeletePagePermanently,
	useRestoreDatabase,
	useRestorePage,
} from "@/entities/page/model/page.mutations";
import {
	useDeletedWorkspaceDatabases,
	usePagesByWorkspace,
	useTrashPages,
} from "@/entities/page/model/page.queries";
import { useRestoreTeamspace } from "@/entities/teamspace/model/teamspace.mutations";
import {
	useArchivedTeamspaces,
	useTeamspaces,
} from "@/entities/teamspace/model/teamspace.queries";
import { useWorkspacePeople } from "@/entities/workspace-member/model/workspace-member.queries";
import { useWorkspaceAccess } from "@/entities/workspace/model/workspace.queries";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";

import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Input } from "@/shared/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { DeletePagePermanentlyDialog } from "./delete-page-permanently-dialog";

const TRASH_FILTER_CLASS =
	"rounded-full px-2 text-xs font-normal text-muted-foreground has-[>svg]:px-2";

type TrashPlace = "private" | "teamspace" | "page";

interface TrashFilterOption {
	value: string;
	label: string;
}

function TrashFilterMenu({
	label,
	anyLabel,
	value,
	options,
	onChange,
}: {
	label: string;
	anyLabel: string;
	value: string | undefined;
	options: TrashFilterOption[];
	onChange: (value: string | undefined) => void;
}) {
	const selected = options.find((option) => option.value === value);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type='button'
					variant='outline'
					size='xs'
					className={[
						TRASH_FILTER_CLASS,
						"max-w-[150px]",
						selected ? "border-primary/40 bg-primary/5 text-foreground" : "",
					].join(" ")}
				>
					<span className='truncate'>
						{selected ? `${label}: ${selected.label}` : label}
					</span>
					<ChevronDown className='size-3 shrink-0' />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align='start' className='max-h-64 w-52 overflow-y-auto'>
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

interface PageTrashPopoverProps {
	workspaceId: string;
	children: ReactNode;
}

interface TrashItem {
	kind: "page" | "database" | "teamspace";
	id: string;
	/** The page itself, or the page that holds the database. */
	pageId: string;
	title: string;
	icon: string | null;
	location: string;
	deletedAt: string | null;
	deletedBy: string | null;
	place: TrashPlace;
	teamspaceId: string | null;
}

export function PageTrashPopover({
	workspaceId,
	children,
}: PageTrashPopoverProps) {
	const t = useTranslations("trash");
	const tCommon = useTranslations("common");
	const locale = useLocale();
	const [open, setOpen] = useState(false);

	const [search, setSearch] = useState("");
	const [deletedByFilter, setDeletedByFilter] = useState<string>();
	const [placeFilter, setPlaceFilter] = useState<string>();
	const [teamspaceFilter, setTeamspaceFilter] = useState<string>();
	const [itemPendingDelete, setItemPendingDelete] = useState<
		(TrashItem & { kind: "page" | "database" }) | null
	>(null);

	const { data: pages = [], isLoading: isPagesLoading } = useTrashPages(
		open ? workspaceId : undefined,
	);

	const { data: databases = [], isLoading: isDatabasesLoading } =
		useDeletedWorkspaceDatabases(open ? workspaceId : undefined);

	// Already cached by the sidebar; used to name the page holding a database.
	const { data: workspacePages = [] } = usePagesByWorkspace(
		open ? workspaceId : undefined,
	);

	const { data: archivedTeamspaces = [], isLoading: isTeamspacesLoading } =
		useArchivedTeamspaces(workspaceId, open);

	const { data: activeTeamspaces = [] } = useTeamspaces(workspaceId, open);

	const { data: people = [] } = useWorkspacePeople(workspaceId, open);

	const { data: access } = useWorkspaceAccess(workspaceId);
	const canDeletePermanently =
		access?.permissions.includes("page.permanent_delete") ?? false;

	const isLoading =
		isPagesLoading || isDatabasesLoading || isTeamspacesLoading;

	const restoreMutation = useRestorePage();

	const restoreDatabaseMutation = useRestoreDatabase();

	const deleteMutation = useDeletePagePermanently();

	const deleteDatabaseMutation = useDeleteDatabasePermanently();

	const restoreTeamspaceMutation = useRestoreTeamspace();

	const allItems = useMemo(() => {
		const trashPageMap = new Map(pages.map((page) => [page.id, page]));

		const workspacePageMap = new Map(
			workspacePages.map((page) => [page.id, page]),
		);

		const pageItems = pages.map((page): TrashItem => {
			const parentPage = page.parent_page_id
				? trashPageMap.get(page.parent_page_id)
				: undefined;

			return {
				kind: "page",
				id: page.id,
				pageId: page.id,
				title: page.title,
				icon: page.icon,
				location: parentPage
					? parentPage.title || tCommon("untitled")
					: page.teamspace_id
						? t("teamspace")
						: t("private"),
				deletedAt: page.deletedAt,
				deletedBy: page.deletedBy,
				place: page.parent_page_id
					? "page"
					: page.teamspace_id
						? "teamspace"
						: "private",
				teamspaceId: page.teamspace_id,
			};
		});

		const databaseItems = databases.map(
			(database): TrashItem => ({
				kind: "database",
				id: database.id,
				pageId: database.pageId,
				title: database.name,
				icon: null,
				location:
					workspacePageMap.get(database.pageId)?.title || tCommon("untitled"),
				deletedAt: database.deletedAt,
				deletedBy: null,
				place: "page",
				teamspaceId: workspacePageMap.get(database.pageId)?.teamspace_id ?? null,
			}),
		);

		const teamspaceItems = archivedTeamspaces.map(
			(teamspace): TrashItem => ({
				kind: "teamspace",
				id: teamspace.id,
				pageId: teamspace.id,
				title: teamspace.name,
				icon: teamspace.icon,
				location: t("teamspace"),
				deletedAt: teamspace.updatedAt,
				deletedBy: null,
				place: "teamspace",
				teamspaceId: teamspace.id,
			}),
		);

		return [...pageItems, ...databaseItems, ...teamspaceItems].sort((a, b) =>
			(b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""),
		);
	}, [pages, databases, workspacePages, archivedTeamspaces, t, tCommon]);

	const filteredItems = useMemo(() => {
		const keyword = search.trim().toLowerCase();

		return allItems.filter(
			(item) =>
				(item.title || tCommon("untitled")).toLowerCase().includes(keyword) &&
				(!deletedByFilter || item.deletedBy === deletedByFilter) &&
				(!placeFilter || item.place === placeFilter) &&
				(!teamspaceFilter || item.teamspaceId === teamspaceFilter),
		);
	}, [allItems, search, deletedByFilter, placeFilter, teamspaceFilter, tCommon]);

	const deletedByOptions = useMemo(() => {
		const names = new Map(
			people.map((person) => [person.user_id, person.full_name || person.email]),
		);
		const ids = new Set(
			allItems.flatMap((item) => (item.deletedBy ? [item.deletedBy] : [])),
		);

		return [...ids].map((id) => ({
			value: id,
			label: names.get(id) ?? t("otherPerson"),
		}));
	}, [allItems, people, t]);

	const teamspaceOptions = useMemo(() => {
		const names = new Map(
			[...activeTeamspaces, ...archivedTeamspaces].map((teamspace) => [
				teamspace.id,
				teamspace.name,
			]),
		);
		const ids = new Set(
			allItems.flatMap((item) => (item.teamspaceId ? [item.teamspaceId] : [])),
		);

		return [...ids].map((id) => ({
			value: id,
			label: names.get(id) ?? t("teamspace"),
		}));
	}, [allItems, activeTeamspaces, archivedTeamspaces, t]);

	const placeOptions = [
		{ value: "private", label: t("private") },
		{ value: "teamspace", label: t("teamspace") },
		{ value: "page", label: t("inPage") },
	];

	const formatDeletedAt = (value: string | null) => {
		if (!value) {
			return "";
		}

		return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en", {
			month: "short",
			day: "numeric",
			year: "numeric",
		}).format(new Date(value));
	};

	const handleRestore = (item: TrashItem) => {
		if (item.kind === "teamspace") {
			restoreTeamspaceMutation.mutate(item.id, {
				onSuccess: () => toast.success(t("restored", { title: item.title })),
				onError: (error) =>
					toast.error(
						getApiErrorMessage(error, t("restoreFailed")),
					),
			});

			return;
		}

		if (item.kind === "page") {
			restoreMutation.mutate({
				pageId: item.id,
				workspaceId,
			});

			return;
		}

		restoreDatabaseMutation.mutate({
			pageId: item.pageId,
			databaseId: item.id,
			workspaceId,
		});
	};

	const handleDeletePermanently = () => {
		if (!itemPendingDelete) {
			return;
		}

		const options = {
			onSuccess: () => {
				setItemPendingDelete(null);
			},
		};

		if (itemPendingDelete.kind === "page") {
			deleteMutation.mutate(
				{
					pageId: itemPendingDelete.id,

					workspaceId,
				},
				options,
			);

			return;
		}

		deleteDatabaseMutation.mutate(
			{
				pageId: itemPendingDelete.pageId,
				databaseId: itemPendingDelete.id,
				workspaceId,
			},
			options,
		);
	};

	const isRestoring =
		restoreMutation.isPending ||
		restoreDatabaseMutation.isPending ||
		restoreTeamspaceMutation.isPending;

	const isDeleting =
		deleteMutation.isPending || deleteDatabaseMutation.isPending;

	return (
		<>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>{children}</PopoverTrigger>

				<PopoverContent
					side='right'
					align='end'
					sideOffset={8}
					collisionPadding={12}
					className={[
						"flex w-[420px]",
						"max-h-[min(420px,calc(100vh-24px))]",
						"max-w-[calc(100vw-24px)]",
						"flex-col gap-1.5",
						"overflow-hidden rounded-[10px]",
						"border bg-popover p-2.5",
						"shadow-elevated",
					].join(" ")}
				>
					{/* Header */}
					<div className='flex shrink-0 flex-col gap-1.5'>
						{/* Search */}
						<div className='relative'>
							<Search
								className={[
									"absolute left-2.5 top-1/2",
									"size-3.5 -translate-y-1/2",
									"text-muted-foreground",
								].join(" ")}
							/>

							<Input
								autoFocus
								value={search}
								placeholder={t("search")}
								className='h-8 pl-[30px] placeholder:text-faint'
								onChange={(event) => {
									setSearch(event.target.value);
								}}
							/>
						</div>

						{/* Filters */}
						<div className='flex flex-wrap items-center gap-1.5'>
							<TrashFilterMenu
								label={t("deletedBy")}
								anyLabel={t("all")}
								value={deletedByFilter}
								options={deletedByOptions}
								onChange={setDeletedByFilter}
							/>

							<TrashFilterMenu
								label={t("in")}
								anyLabel={t("all")}
								value={placeFilter}
								options={placeOptions}
								onChange={setPlaceFilter}
							/>

							<TrashFilterMenu
								label={t("teamspaces")}
								anyLabel={t("all")}
								value={teamspaceFilter}
								options={teamspaceOptions}
								onChange={setTeamspaceFilter}
							/>
						</div>
					</div>

					{/* Trash List */}
					<div className='min-h-0 flex-1 overflow-y-auto'>
						{isLoading && (
							<div className='px-3 py-8 text-center text-sm text-muted-foreground'>
								{t("loading")}
							</div>
						)}

						{!isLoading && filteredItems.length === 0 && (
							<div className='px-3 py-10 text-center text-sm text-muted-foreground'>
								{t("empty")}
							</div>
						)}

						{!isLoading &&
							filteredItems.map((item) => (
								<div
									key={`${item.kind}-${item.id}`}
									className={[
										"group/trash",
										"flex h-11 items-center gap-2.5",
										"rounded-md px-2.5",
										"hover:bg-accent",
									].join(" ")}
								>
									{/* Icon */}
									<div className='flex size-4 shrink-0 items-center justify-center'>
										{item.icon ? (
											<span className='text-sm'>
												{item.icon}
											</span>
										) : item.kind === "teamspace" ? (
											<Users className='size-4 text-muted-foreground' />
										) : item.kind === "database" ? (
											<Database className='size-4 text-muted-foreground' />
										) : (
											<FileText className='size-4 text-muted-foreground' />
										)}
									</div>

									{/* Item info */}
									<div className='min-w-0 flex-1'>
										{/* Title */}
										<div className='truncate text-[13.5px] font-medium leading-5'>
											{item.title || tCommon("untitled")}
										</div>

										{/* Parent / location */}
										<div className='truncate text-xs leading-[17px] text-faint'>
											{item.location}

											{item.deletedAt
												? t("deletedAt", {
														date: formatDeletedAt(item.deletedAt),
													})
												: ""}
										</div>
									</div>

									{/* Actions */}
									<div className='flex shrink-0 items-center gap-0.5'>
										{/* Restore */}
										<Button
											type='button'
											variant='ghost'
											size='icon-sm'
											className='text-muted-foreground'
											disabled={isRestoring}
											title={t("restore")}
											onClick={() => {
												handleRestore(item);
											}}
										>
											<RotateCcw className='size-3.5' />
										</Button>

										{/* Delete permanently */}
										{canDeletePermanently && item.kind !== "teamspace" && (
											<Button
												type='button'
												variant='ghost'
												size='icon-sm'
												className='text-muted-foreground hover:text-destructive'
												disabled={isDeleting}
												title={t("deletePermanently")}
												onClick={() => {
													const { kind } = item;

													if (kind !== "teamspace") {
														setItemPendingDelete({ ...item, kind });
													}
												}}
											>
												<Trash2 className='size-3.5' />
											</Button>
										)}
									</div>
								</div>
							))}
					</div>

					{/* Footer */}
					<div className='flex shrink-0 items-center gap-1.5 border-t px-2.5 pb-0.5 pt-2 text-xs leading-[17px] text-faint'>
						<TriangleAlert className='size-3.5 shrink-0' />
						{canDeletePermanently
							? t("footerOwner")
							: t("footerMember")}
					</div>
				</PopoverContent>
			</Popover>
			<DeletePagePermanentlyDialog
				item={itemPendingDelete}
				open={Boolean(itemPendingDelete)}
				onOpenChange={(open) => {
					if (!open) {
						setItemPendingDelete(null);
					}
				}}
				onConfirm={handleDeletePermanently}
				isPending={isDeleting}
			/>
		</>
	);
}
