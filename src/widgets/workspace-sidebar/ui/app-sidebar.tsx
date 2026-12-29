"use client";

import {
	Blocks,
	Command,
	Home,
	Inbox,
	MessageCircleQuestion,
	Search,
	Sparkles,
	Trash2,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Fragment, useCallback, useState } from "react";
import { toast } from "sonner";

import { useWorkspaceSubscription } from "@/entities/billing/model/billing.queries";
import {
	usePagesByWorkspace,
	useWorkspaceDatabases,
} from "@/entities/page/model/page.queries";
import { useTeamspaces } from "@/entities/teamspace/model/teamspace.queries";
import { useSelectWorkspace } from "@/entities/workspace/model/workspace.mutations";
import {
	useWorkspaceAccess,
	useWorkspaces,
} from "@/entities/workspace/model/workspace.queries";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";

import { useUser } from "@/features/auth";
import { PageSearchDialog, usePageSearchDialog } from "@/features/page-search";
import { GuideTourRunner, isUserGuideEnabled } from "@/features/user-guide";
import { BillingDialog } from "@/features/workspace-billing";
import { SettingsDialog } from "@/features/workspace-settings";

import { Skeleton } from "@/shared/ui/skeleton";
import { NavFavorites } from "@/widgets/workspace-sidebar/ui/nav-favorites";
import {
	NavMain,
	type NavMainAction,
	type NavMainItem,
} from "@/widgets/workspace-sidebar/ui/nav-main";
import { NavPrivatePages } from "@/widgets/workspace-sidebar/ui/nav-private";
import { NavSecondary } from "@/widgets/workspace-sidebar/ui/nav-secondary";
import {
	Sidebar,
	SidebarContent,
	SidebarHeader,
	SidebarResizeHandle,
	useSidebar,
} from "@/widgets/workspace-sidebar/ui/sidebar";
import { TeamSwitcher } from "@/widgets/workspace-sidebar/ui/team-switcher";

import { useUnreadNotificationCount } from "@/entities/notification/model/notification.queries";
import { useNotificationRealtime } from "@/entities/notification/model/notification.realtime";
import { useBillingRealtime } from "@/entities/billing/model/billing.realtime";
import { useGoogleCalendarSyncRealtime } from "@/entities/database/model/google-calendar-sync.realtime";
import { usePageShareInboxRealtime } from "@/entities/page-share/model/page-share.realtime";
import { usePageTreeRealtime } from "@/entities/page/model/page.realtime";
import { useTeamspaceRealtime } from "@/entities/teamspace/model/teamspace.realtime";
import { useTemplatePurchaseRealtime } from "@/entities/template/model/template.realtime";
import { useWorkspaceExportRealtime } from "@/entities/workspace-export/model/workspace-export.realtime";
import { useWorkspaceRealtime } from "@/entities/workspace/model/workspace.realtime";
import { InboxFlyout, type InboxCloseReason } from "./inbox-flyout";
import { InboxSidebar } from "./inbox-sidebar";
import { NavSharedPages } from "./nav-shared-pages";
import { NavTeamspaces } from "./nav-teamspaces";
import { PlanExpiredBanner } from "./plan-expired-banner";

/**
 * Phải khớp với permission mà:
 *
 * GET /workspaces/:workspaceId/access
 *
 * trả về trong permissions[].
 *
 * Nếu backend của bạn trả string khác,
 * chỉ cần sửa constant này.
 */
const WORKSPACE_MEMBER_ADD_PERMISSION = "workspace.member.add";
const WORKSPACE_MEMBER_UPDATE_ROLE_PERMISSION = "workspace.member.update_role";
const WORKSPACE_MEMBER_REMOVE_PERMISSION = "workspace.member.remove";

const data = {
	teams: {
		name: "Acme Inc",
		logo: Command,
		plan: "Enterprise",
	},

	navMain: [
		{
			title: "search",
			url: "#",
			icon: Search,
			action: "search",
			badge: "Ctrl K",
		},
		{
			title: "askAi",
			url: "/dashboard/ai",
			icon: Sparkles,
			action: "ai",
		},
		{
			title: "home",
			url: "/dashboard",
			icon: Home,
			action: "home",
		},
		{
			title: "inbox",
			url: "#",
			icon: Inbox,
			action: "inbox",
		},
	] satisfies NavMainItem[],

	navSecondary: [
		{
			title: "templates",
			url: "/dashboard/templates",
			icon: Blocks,
		},
		{
			title: "trash",
			url: "#",
			icon: Trash2,
			action: "trash" as const,
		},
		{
			title: "guide",
			url: "/dashboard/guide",
			icon: MessageCircleQuestion,
		},
	],
};

const SidebarView = {
	WORKSPACE: "workspace",
	INBOX: "inbox",
} as const;

type SidebarView = (typeof SidebarView)[keyof typeof SidebarView];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
	const t = useTranslations("sidebar");
	const pathname = usePathname();
	const router = useRouter();

	const {
		data: workspaces = [],
		isLoading,
		isError,
		isSuccess,
	} = useWorkspaces();
	const hasNoWorkspace = isSuccess && workspaces.length === 0;

	const { user } = useUser();

	const selectWorkspaceMutation = useSelectWorkspace();

	const [view, setView] = useState<SidebarView>(SidebarView.WORKSPACE);

	const { isMobile, setOpen, setOpenMobile } = useSidebar();

	const isInboxPanelOpen = view === SidebarView.INBOX && !isMobile;

	const closeInbox = useCallback(
		(reason: InboxCloseReason | "navigate") => {
			setView(SidebarView.WORKSPACE);
			if (reason === "escape") {
				document
					.querySelector<HTMLElement>("[data-nav-action='inbox']")
					?.focus();
			}
		},
		[],
	);

	const activePageId =
		pathname.startsWith("/page/") || pathname.startsWith("/database/")
			? pathname.split("/")[2]
			: undefined;

	/**
	 * Workspace hiện tại.
	 */
	const hasLastActiveWorkspace =
		Boolean(user?.lastActiveWorkspaceId) &&
		workspaces.some(
			(workspace) => workspace.id === user?.lastActiveWorkspaceId,
		);

	const currentWorkspaceId = hasLastActiveWorkspace
		? user?.lastActiveWorkspaceId
		: workspaces[0]?.id;

	const currentWorkspace = workspaces.find(
		(workspace) => workspace.id === currentWorkspaceId,
	);

	// `user` clears on sign-out, which stops the unread-count polling.
	const { data: unreadNotificationCount } = useUnreadNotificationCount(
		Boolean(user) && !isLoading,
		currentWorkspaceId ?? undefined,
	);
	useNotificationRealtime(user?.id);
	usePageTreeRealtime(currentWorkspaceId ?? undefined, user?.id);
	useWorkspaceRealtime(currentWorkspaceId ?? undefined, user?.id);
	useTeamspaceRealtime(currentWorkspaceId ?? undefined, user?.id);
	useBillingRealtime(currentWorkspaceId ?? undefined);
	usePageShareInboxRealtime(user?.id);
	useWorkspaceExportRealtime(user?.id);
	useGoogleCalendarSyncRealtime(user?.id);
	useTemplatePurchaseRealtime(user?.id);

	/**
	 * Workspace access.
	 *
	 * Response:
	 *
	 * {
	 *   membership_type: "MEMBER" | "GUEST",
	 *   roles: [],
	 *   permissions: []
	 * }
	 */
	const workspaceAccessQuery = useWorkspaceAccess(currentWorkspaceId ?? "");

	const membershipType =
		!isError &&
		workspaceAccessQuery.isSuccess &&
		workspaceAccessQuery.data.workspace_id === currentWorkspaceId
			? workspaceAccessQuery.data.membership_type
			: undefined;

	const workspacePermissions =
		workspaceAccessQuery.isSuccess &&
		workspaceAccessQuery.data.workspace_id === currentWorkspaceId
			? workspaceAccessQuery.data.permissions
			: [];

	const isGuest = membershipType === "GUEST";

	const isMember = membershipType === "MEMBER";

	const { data: workspaceSubscription } = useWorkspaceSubscription(
		currentWorkspaceId ?? "",
		isMember,
	);

	/**
	 * Không dựa vào role OWNER/MEMBER.
	 *
	 * UI dựa trực tiếp vào permission
	 * mà backend cấp.
	 */
	const canInviteMembers =
		isMember &&
		workspacePermissions.includes(WORKSPACE_MEMBER_ADD_PERMISSION);
	const canUpdateMemberRole =
		isMember &&
		workspacePermissions.includes(WORKSPACE_MEMBER_UPDATE_ROLE_PERMISSION);
	const canRemoveMember =
		isMember &&
		workspacePermissions.includes(WORKSPACE_MEMBER_REMOVE_PERMISSION);

	const isAccessLoading =
		isLoading ||
		(Boolean(currentWorkspaceId) && workspaceAccessQuery.isPending);

	/**
	 * MEMBER mới load toàn bộ pages
	 * của workspace.
	 *
	 * GUEST chỉ xem Shared Pages.
	 */
	const {
		data: pages = [],
		isLoading: isPagesLoading,
		isError: isPagesError,
	} = usePagesByWorkspace(currentWorkspaceId ?? undefined, isMember);

	const { data: databases = [] } = useWorkspaceDatabases(
		currentWorkspaceId ?? undefined,
		isMember,
	);

	/**
	 * Teamspaces chỉ load đối với MEMBER.
	 */
	const {
		data: teamspaces = [],
		isLoading: isTeamspacesLoading,
		isError: isTeamspacesError,
	} = useTeamspaces(currentWorkspaceId ?? "", isMember);

	/**
	 * Switch workspace.
	 */
	const handleWorkspaceSelect = (workspaceId: string) => {
		if (workspaceId === currentWorkspaceId) {
			return;
		}

		// Lỗi chỉ báo toast, không để lỗi chưa bắt làm vỡ trang
		selectWorkspaceMutation.mutate(workspaceId, {
			onSuccess: () => {
				if (pathname !== "/dashboard") {
					router.push("/dashboard");
				}
			},
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("openWorkspaceFailed")),
				),
		});
	};

	/**
	 * Main navigation actions.
	 */
	const isAiRoute =
		pathname === "/dashboard/ai" || pathname.startsWith("/dashboard/ai/");

	const setSearchOpen = usePageSearchDialog((state) => state.setOpen);

	const handleMainAction = (action: NavMainAction) => {
		switch (action) {
			case "home":
				setView(SidebarView.WORKSPACE);
				if (pathname !== "/dashboard") {
					router.push("/dashboard");
				}
				break;

			case "inbox":
				setView((current) =>
					current === SidebarView.INBOX
						? SidebarView.WORKSPACE
						: SidebarView.INBOX,
				);
				break;

			case "ai":
				setView(SidebarView.WORKSPACE);
				router.push("/dashboard/ai");
				break;

			case "search":
				setSearchOpen(true);
				break;
		}
	};

	const isGuideRoute = pathname.startsWith("/dashboard/guide");
	const isSecurityRoute = pathname === "/settings/security";

	const activeMainAction: NavMainAction | undefined =
		view === SidebarView.INBOX
			? "inbox"
			: isAiRoute
				? "ai"
				: isGuideRoute || isSecurityRoute
					? undefined
					: "home";

	/**
	 * Inbox unread badge.
	 */
	const unreadCount = unreadNotificationCount?.count ?? 0;

	const navMainItems: NavMainItem[] = data.navMain.map((item) => {
		const translated = { ...item, title: t(`nav.${item.title}`) };

		if (item.action !== "inbox") {
			return translated;
		}

		return {
			...translated,
			badge: unreadCount > 0 ? String(unreadCount) : undefined,
		};
	});

	const guideEnabled = isUserGuideEnabled();

	const navSecondaryItems = data.navSecondary
		.filter((item) => item.title !== "guide" || guideEnabled)
		.map((item) => ({
			...item,
			title: t(`nav.${item.title}`),
		}));

	/**
	 * Guest chỉ được thấy Inbox trong
	 * nav chính.
	 */
	const guestNavMainItems = navMainItems.filter(
		(item) => item.action === "inbox",
	);

	return (
		<>
			{isMember && guideEnabled && (
				<GuideTourRunner
					isMobile={isMobile}
					setOpen={setOpen}
					setOpenMobile={setOpenMobile}
				/>
			)}

			<Fragment key={currentWorkspaceId}>
				{/* Always mounted so ?upgrade=1 links work on any plan. */}
				{isSuccess && currentWorkspace && (
					<BillingDialog
						workspaceId={currentWorkspace.id}
						workspaceName={currentWorkspace.name}
						subscription={
							workspaceSubscription?.workspaceId === currentWorkspace.id
								? workspaceSubscription
								: undefined
						}
					/>
				)}
				{isSuccess && (isMember || isGuest || hasNoWorkspace) && (
					<SettingsDialog
						workspaceId={currentWorkspace?.id ?? ""}
						currentUserId={user?.id ?? ""}
						canInviteMembers={canInviteMembers}
						canUpdateMemberRole={canUpdateMemberRole}
						canRemoveMember={canRemoveMember}
						personalOnly={!isMember}
					/>
				)}
			</Fragment>

			<Sidebar
				className='border-sidebar-border has-[[data-inbox-flyout]]:z-30'
				{...props}
			>
				<SidebarHeader>
					{isSuccess && (
						<TeamSwitcher
							key={currentWorkspaceId}
							workspaces={workspaces}
							currentWorkspaceId={currentWorkspaceId ?? undefined}
							subscription={workspaceSubscription}
							membershipType={membershipType}
							canInviteMembers={canInviteMembers}
							user={{ email: user?.email ?? "" }}
							onWorkspaceSelect={handleWorkspaceSelect}
						/>
					)}

					{isMember && (
						<NavMain
							items={navMainItems}
							activeAction={activeMainAction}
							onAction={handleMainAction}
						/>
					)}

					{isMember && currentWorkspaceId && (
						<PageSearchDialog workspaceId={currentWorkspaceId} />
					)}

					{isMember &&
						workspacePermissions.includes("workspace.update") &&
						workspaceSubscription?.status === "PAST_DUE" &&
						workspaceSubscription.workspaceId === currentWorkspaceId && (
							<PlanExpiredBanner subscription={workspaceSubscription} />
						)}

					{(isGuest || hasNoWorkspace) && (
						<NavMain
							items={guestNavMainItems}
							activeAction={
								view === SidebarView.INBOX ? "inbox" : undefined
							}
							onAction={handleMainAction}
						/>
					)}
				</SidebarHeader>

				<SidebarContent>
					{view === SidebarView.INBOX && isMobile ? (
						<InboxSidebar
							unreadCount={unreadCount}
							workspaceId={currentWorkspaceId ?? undefined}
						/>
					) : (
						<>
							{isAccessLoading ? (
								<div
									role='status'
									aria-label={t("loadingWorkspace")}
									className='space-y-5 px-4 py-3'
								>
									{[4, 3, 5].map((rows, group) => (
										<div
											key={group}
											className='space-y-2.5'
										>
											<Skeleton className='h-3 w-16' />
											{Array.from(
												{ length: rows },
												(_, row) => (
													<div
														key={row}
														className='flex items-center gap-2'
													>
														<Skeleton className='size-4 rounded' />
														<Skeleton
															className={
																row % 2
																	? "h-3.5 w-2/3"
																	: "h-3.5 w-4/5"
															}
														/>
													</div>
												),
											)}
										</div>
									))}
								</div>
							) : !isGuest && !isMember ? (
								<p
									role='alert'
									className='px-4 py-2 text-sm text-muted-foreground'
								>
									{!isError && !currentWorkspaceId
										? t("noWorkspace")
										: t("accessLoadFailed")}
								</p>
							) : null}

							{isMember && (
								<NavFavorites
									workspaceId={
										currentWorkspaceId ?? undefined
									}
									activePageId={activePageId}
									pages={pages}
									teamspaces={teamspaces}
								/>
							)}

							{(isGuest || isMember) && (
								<NavSharedPages activePageId={activePageId} />
							)}

							{isMember && !isPagesLoading && !isPagesError && (
								<NavPrivatePages
									workspaceId={currentWorkspaceId as string}
									pages={pages}
									databases={databases}
									teamspaces={teamspaces}
									activePageId={activePageId}
								/>
							)}

							{isMember &&
								!isPagesLoading &&
								!isPagesError &&
								!isTeamspacesLoading &&
								!isTeamspacesError &&
								currentWorkspaceId && (
									<NavTeamspaces
										workspaceId={currentWorkspaceId}
										teamspaces={teamspaces}
										pages={pages}
										databases={databases}
										activePageId={activePageId}
									/>
								)}

							{isMember && (
								<NavSecondary
									workspaceId={currentWorkspaceId as string}
									items={navSecondaryItems}
									className='mt-auto'
								/>
							)}
						</>
					)}
				</SidebarContent>

				<SidebarResizeHandle />

				{!isMobile && (
					<InboxFlyout open={isInboxPanelOpen} onClose={closeInbox}>
						<InboxSidebar
							unreadCount={unreadCount}
							workspaceId={currentWorkspaceId ?? undefined}
							onClose={() => closeInbox("escape")}
							onNavigate={() => closeInbox("navigate")}
						/>
					</InboxFlyout>
				)}
			</Sidebar>
		</>
	);
}
