"use client";

import {
	ChevronRight,
	Compass,
	Ellipsis,
	Link2,
	LogOut,
	Mail,
	MoreHorizontal,
	Plus,
	Shield,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	buildPageTree,
	getPageTreeHref,
	type PageTreeBase,
	withDatabaseNodes,
} from "@/entities/page/lib/build-page-tree";
import {
	useMovePageToTrash,
} from "@/entities/page/model/page.mutations";
import type { Page, WorkspaceDatabase } from "@/entities/page/model/page.types";
import { PageTree } from "@/entities/page/ui/page-tree";

import {
	useCreateTeamspace,
	useJoinTeamspace,
} from "@/entities/teamspace/model/teamspace.mutations";
import { useMyTeamspaceInvitations } from "@/entities/teamspace/model/teamspace.queries";
import type { Teamspace } from "@/entities/teamspace/model/teamspace.types";

import { CreatePageDialog } from "@/widgets/create-page";
import { BrowseTeamspacesDialog } from "@/features/teamspace/browse-teamspaces/ui/browse-teamspaces-dialog";
import { CreateTeamspaceDialog } from "@/features/teamspace/create-teamspace/ui/create-teamspace-dialog";
import { LeaveTeamspaceDialog } from "@/features/teamspace/manage-teamspace/ui/leave-teamspace-dialog";
import {
	TeamspaceSettingsDialog,
	type TeamspaceSettingsTab,
} from "@/features/teamspace/manage-teamspace/ui/teamspace-settings-dialog";

import { usePlanLimitNotifier } from "@/features/workspace-billing";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { prefetchRoute } from "@/shared/lib/prefetch-route";
import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { PageActionsMenu } from "@/features/page/page-actions/ui/page-actions-menu";
import { usePageCsvImport } from "@/widgets/database-view/ui/database-view-import-dialog";
import {
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
} from "@/widgets/workspace-sidebar/ui/sidebar";

interface NavTeamspacesProps {
	workspaceId: string;
	teamspaces: Teamspace[];
	pages: Page[];
	databases: WorkspaceDatabase[];
	activePageId?: string;
}

export function NavTeamspaces({
	workspaceId,
	teamspaces,
	pages,
	databases,
	activePageId,
}: NavTeamspacesProps) {
	const t = useTranslations("sidebar.teamspaces");

	const router = useRouter();

	const movePageToTrashMutation = useMovePageToTrash();

	const [createPageDialogOpen, setCreatePageDialogOpen] = useState(false);

	const [selectedTeamspaceId, setSelectedTeamspaceId] = useState<
		string | null
	>(null);

	const [selectedParentPageId, setSelectedParentPageId] = useState<
		string | null
	>(null);

	const createTeamspaceMutation = useCreateTeamspace();
	const notifyPlanLimit = usePlanLimitNotifier(workspaceId);

	const [createTeamspaceDialogOpen, setCreateTeamspaceDialogOpen] =
		useState(false);

	const [browseDialogOpen, setBrowseDialogOpen] = useState(false);

	// Stores the id so the dialog always renders the latest teamspace data.
	const [settingsTarget, setSettingsTarget] = useState<{
		teamspaceId: string;
		tab: TeamspaceSettingsTab;
	} | null>(null);

	const settingsTeamspace = settingsTarget
		? teamspaces.find((teamspace) => teamspace.id === settingsTarget.teamspaceId)
		: undefined;

	const [teamspaceToLeave, setTeamspaceToLeave] = useState<Teamspace | null>(
		null,
	);

	/**
	 * Tạo Page root trong Teamspace.
	 */
	const handleOpenCreateRootPage = (teamspaceId: string) => {
		setSelectedTeamspaceId(teamspaceId);
		setSelectedParentPageId(null);
		setCreatePageDialogOpen(true);
	};

	/**
	 * Tạo Page con.
	 */
	const handleOpenCreateChildPage = (page: Page) => {
		if (!page.teamspace_id) {
			return;
		}

		setSelectedTeamspaceId(page.teamspace_id);

		setSelectedParentPageId(page.id);

		setCreatePageDialogOpen(true);
	};

	/**
	 * Create Page.
	 */
	const selectedParentPage = pages.find(
		(page) => page.id === selectedParentPageId,
	);

	/**
	 * Create Teamspace.
	 */
	const handleCreateTeamspace = (data: {
		name: string;
		visibility: "OPEN" | "PRIVATE";
	}) => {
		createTeamspaceMutation.mutate(
			{
				workspaceId,
				name: data.name,
				visibility: data.visibility,
			},
			{
				onSuccess: () => {
					setCreateTeamspaceDialogOpen(false);
				},
				onError: (error) => {
					if (notifyPlanLimit(error)) setCreateTeamspaceDialogOpen(false);
				},
			},
		);
	};

	const handleMovePageToTrash = (page: Page) => {
		movePageToTrashMutation.mutate({
			pageId: page.id,
			workspaceId: page.workspace_id,
		});
	};

	return (
		<SidebarGroup>
			{/* Teamspaces header */}
			<div
				data-tour='teamspace-header'
				className='group/teamspaces flex items-center justify-between'
			>
				<SidebarGroupLabel>{t("title")}</SidebarGroupLabel>

				<div className='flex items-center gap-0.5'>
					<Button
						type='button'
						variant='ghost'
						size='icon'
						disabled={createTeamspaceMutation.isPending}
						className='flex h-6 w-6 md:hidden md:group-hover/teamspaces:flex'
						onClick={() => {
							setCreateTeamspaceDialogOpen(true);
						}}
					>
						<Plus size={13} />
					</Button>

					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								type='button'
								variant='ghost'
								size='icon'
								aria-label={t("options")}
								className='flex h-6 w-6 md:hidden md:group-hover/teamspaces:flex md:data-[state=open]:flex'
							>
								<Ellipsis size={13} />
							</Button>
						</DropdownMenuTrigger>

						<DropdownMenuContent align='start' className='w-52'>
							<DropdownMenuItem onSelect={() => setBrowseDialogOpen(true)}>
								<Compass className='size-4' />
								{t("browse")}
							</DropdownMenuItem>

							<DropdownMenuItem asChild>
								<Link href='/teamspaces/invitations'>
									<Mail className='size-4' />
									{t("yourInvitations")}
								</Link>
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			{/* Teamspace list */}
			<SidebarGroupContent>
				{teamspaces.length === 0 && (
					<TeamspacesEmptyState
						onCreate={() => setCreateTeamspaceDialogOpen(true)}
					/>
				)}

				<div className='space-y-0.5'>
					{teamspaces.map((teamspace) => {
						const teamspacePages = pages.filter(
							(page) => page.teamspace_id === teamspace.id,
						);

						return (
							<TeamspaceItem
								key={teamspace.id}
								teamspace={teamspace}
								pages={teamspacePages}
								databases={databases}
								allPages={pages}
								teamspaces={teamspaces}
								activePageId={activePageId}
								onOpenPage={(page) => {
									router.push(getPageTreeHref(page));
								}}
								onPrefetchPage={(page) => {
									prefetchRoute(router, getPageTreeHref(page));
								}}
								onCreateRootPage={() => {
									handleOpenCreateRootPage(teamspace.id);
								}}
								onCreateChildPage={handleOpenCreateChildPage}
								onMovePageToTrash={handleMovePageToTrash}
								onOpenSettings={(tab) => {
									setSettingsTarget({
										teamspaceId: teamspace.id,
										tab,
									});
								}}
								onLeave={() => setTeamspaceToLeave(teamspace)}
							/>
						);
					})}
				</div>
			</SidebarGroupContent>

			<CreatePageDialog
				open={createPageDialogOpen}
				onOpenChange={(open) => {
					setCreatePageDialogOpen(open);

					if (!open) {
						setSelectedTeamspaceId(null);

						setSelectedParentPageId(null);
					}
				}}
				workspaceId={workspaceId}
				defaultLocation={{
					teamspaceId: selectedTeamspaceId,
					parentPage: selectedParentPage ?? null,
				}}
			/>

			<CreateTeamspaceDialog
				open={createTeamspaceDialogOpen}
				onOpenChange={setCreateTeamspaceDialogOpen}
				onCreate={handleCreateTeamspace}
				isLoading={createTeamspaceMutation.isPending}
			/>

			{settingsTarget && settingsTeamspace && (
				<TeamspaceSettingsDialog
					key={`${settingsTarget.teamspaceId}:${settingsTarget.tab}`}
					teamspace={settingsTeamspace}
					initialTab={settingsTarget.tab}
					open
					onOpenChange={(open) => {
						if (!open) setSettingsTarget(null);
					}}
				/>
			)}

			<BrowseTeamspacesDialog
				workspaceId={workspaceId}
				open={browseDialogOpen}
				onOpenChange={setBrowseDialogOpen}
			/>

			{teamspaceToLeave && (
				<LeaveTeamspaceDialog
					key={teamspaceToLeave.id}
					teamspace={teamspaceToLeave}
					onClose={() => setTeamspaceToLeave(null)}
				/>
			)}
		</SidebarGroup>
	);
}

/**
 * The list already contains every open teamspace, so an empty list means the
 * workspace has none the user can see: point to creating one or to invitations,
 * which may belong to another workspace.
 */
function TeamspacesEmptyState({ onCreate }: { onCreate: () => void }) {
	const t = useTranslations("sidebar.teamspaces");

	const { data: invitations = [] } = useMyTeamspaceInvitations();

	const pendingCount = invitations.filter(
		(invitation) => invitation.status === "PENDING",
	).length;

	return (
		<div className='flex flex-col gap-1.5 px-2 py-1.5 text-xs text-muted-foreground'>
			<p>{t("empty")}</p>

			<button
				type='button'
				onClick={onCreate}
				className='flex w-fit items-center gap-1.5 rounded-sm font-medium text-sidebar-foreground/80 hover:text-sidebar-foreground'
			>
				<Plus className='size-3.5' />
				{t("create")}
			</button>

			{pendingCount > 0 && (
				<Link
					href='/teamspaces/invitations'
					className='flex w-fit items-center gap-1.5 rounded-sm font-medium text-primary hover:underline'
				>
					<Mail className='size-3.5' />
					{t("pendingInvitations", { count: pendingCount })}
				</Link>
			)}
		</div>
	);
}

interface TeamspaceItemProps {
	teamspace: Teamspace;

	pages: Page[];

	databases: WorkspaceDatabase[];

	allPages: Page[];

	teamspaces: Teamspace[];

	activePageId?: string;

	isCreatingPage?: boolean;

	onOpenPage: (page: PageTreeBase) => void;

	onPrefetchPage: (page: PageTreeBase) => void;

	onCreateRootPage: () => void;

	onCreateChildPage: (page: Page) => void;

	onMovePageToTrash: (page: Page) => void;

	onOpenSettings: (tab: TeamspaceSettingsTab) => void;

	onLeave: () => void;
}

function TeamspaceItem({
	teamspace,
	pages,
	databases,
	allPages,
	teamspaces,
	activePageId,
	isCreatingPage = false,
	onOpenPage,
	onPrefetchPage,
	onCreateRootPage,
	onCreateChildPage,
	onMovePageToTrash,
	onOpenSettings,
	onLeave,
}: TeamspaceItemProps) {
	const t = useTranslations("sidebar.teamspaces");

	const tSidebar = useTranslations("sidebar");

	const [expanded, setExpanded] = useState(true);
	const csvImport = usePageCsvImport("child_page");

	const pageTree = buildPageTree(withDatabaseNodes(pages, databases));

	const hasPages = pageTree.length > 0;

	const isMember = Boolean(teamspace.myRole);

	const isOwner = teamspace.myRole === "OWNER";

	const canJoin = !isMember && teamspace.visibility === "OPEN";

	const joinMutation = useJoinTeamspace();

	const handleJoin = () => {
		joinMutation.mutate(teamspace.id, {
			onSuccess: () => toast.success(t("joined", { name: teamspace.name })),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("joinFailed"))),
		});
	};

	return (
		<div>
			{/* Teamspace row */}
			<div
				data-tour={isOwner ? "teamspace-row" : undefined}
				className={[
					"group/teamspace flex h-7 items-center rounded-md",
					"hover:bg-sidebar-accent",
				].join(" ")}
			>
				{/* Teamspace icon / Chevron */}
				<button
					type='button'
					className={[
						"group/icon relative flex size-6 shrink-0 items-center justify-center rounded-sm",
						hasPages
							? "cursor-pointer hover:bg-sidebar-accent-foreground/10"
							: "cursor-default",
					].join(" ")}
					onClick={(event) => {
						event.stopPropagation();

						if (!hasPages) {
							return;
						}

						setExpanded((value) => !value);
					}}
				>
					{/* Icon mặc định */}
					<span
						className={[
							"flex items-center justify-center text-sm",
							hasPages ? "group-hover/icon:hidden" : "",
						].join(" ")}
					>
						{teamspace.icon || "🏠"}
					</span>

					{/* Hover icon -> Chevron */}
					{hasPages && (
						<ChevronRight
							className={[
								"absolute hidden size-4",
								"group-hover/icon:block",
								"transition-transform duration-150",
								expanded ? "rotate-90" : "",
							].join(" ")}
						/>
					)}
				</button>

				{/* Teamspace name */}
				<button
					type='button'
					className='min-w-0 flex-1 truncate text-left text-[13.5px]'
					onClick={() => {
						if (hasPages) {
							setExpanded((value) => !value);
						}
					}}
				>
					{teamspace.name}
				</button>

				{canJoin && (
					<button
						type='button'
						disabled={joinMutation.isPending}
						className='mr-1 flex h-6 shrink-0 items-center rounded-sm px-2 text-xs font-medium text-muted-foreground md:hidden md:group-hover/teamspace:flex hover:bg-sidebar-accent-foreground/10 hover:text-sidebar-foreground md:focus-visible:flex md:disabled:flex disabled:opacity-50'
						onClick={(event) => {
							event.stopPropagation();

							handleJoin();
						}}
					>
						{joinMutation.isPending ? t("joining") : t("join")}
					</button>
				)}

				{isMember && (
					<div className='mr-1 flex shrink-0 items-center gap-0.5 md:hidden md:group-hover/teamspace:flex md:has-[[data-state=open]]:flex'>
						{/* Create root Page */}
						<button
							type='button'
							disabled={isCreatingPage}
							className='flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-sidebar-accent-foreground/10 hover:text-sidebar-foreground disabled:pointer-events-none disabled:opacity-50'
							onClick={(event) => {
								event.stopPropagation();

								onCreateRootPage();

								setExpanded(true);
							}}
						>
							<Plus size={13} />
						</button>

						{/* More */}
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<button
									type='button'
									aria-label={t("itemOptions", { name: teamspace.name })}
									className='flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-sidebar-accent-foreground/10 hover:text-sidebar-foreground'
									onClick={(event) => event.stopPropagation()}
								>
									<MoreHorizontal size={13} />
								</button>
							</DropdownMenuTrigger>

							<DropdownMenuContent align='start' className='w-52'>
								<DropdownMenuItem
									data-tour='teamspace-members'
									onSelect={() => onOpenSettings("members")}
								>
									<Users className='size-4' />
									{t("members")}
								</DropdownMenuItem>

								{isOwner && (
									<>
										<DropdownMenuItem onSelect={() => onOpenSettings("links")}>
											<Link2 className='size-4' />
											{t("inviteLinks")}
										</DropdownMenuItem>

										<DropdownMenuItem onSelect={() => onOpenSettings("access")}>
											<Shield className='size-4' />
											{t("access")}
										</DropdownMenuItem>
									</>
								)}

								<DropdownMenuSeparator />

								<DropdownMenuItem variant='destructive' onSelect={onLeave}>
									<LogOut className='size-4' />
									{t("leave")}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				)}
			</div>

			{/* Pages */}
			{expanded && hasPages && (
				<div className='ml-4'>
					<PageTree
						pages={pageTree}
						activePageId={activePageId}
						onOpenPage={onOpenPage}
						onPrefetchPage={onPrefetchPage}
						onCreateChild={(page) => {
							if (!("kind" in page)) {
								onCreateChildPage(page);
							}
						}}
						renderActions={(page) =>
							"kind" in page ? null : (
								<PageActionsMenu
									page={page}
									pages={allPages}
									teamspaces={teamspaces}
									onMoveToTrash={onMovePageToTrash}
									onImportCsv={csvImport.openFor}
								>
									<button
										type='button'
										aria-label={tSidebar("morePageActions")}
										className={[
											"flex size-6 shrink-0 items-center justify-center rounded-sm",
											"text-muted-foreground",
											"hover:bg-sidebar-accent-foreground/10",
											"hover:text-sidebar-foreground",
										].join(" ")}
										onClick={(event) => {
											event.stopPropagation();
										}}
									>
										<MoreHorizontal className='size-3.5' />
									</button>
								</PageActionsMenu>
							)
						}
					/>
				</div>
			)}

			{csvImport.dialog}
		</div>
	);
}
