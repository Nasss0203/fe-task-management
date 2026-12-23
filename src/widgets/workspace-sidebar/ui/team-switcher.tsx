"use client";

import {
	ArrowUpCircle,
	Check,
	ChevronDown,
	CircleUser,
	LogOut,
	Mail,
	Plus,
	Settings as SettingsIcon,
	Store,
	UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { useLogout } from "@/features/auth";
import {
	SettingsDialog,
	useSettingsDialog,
} from "@/features/workspace-settings";

import { Badge } from "@/shared/ui/badge";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import type { WorkspaceSubscription } from "@/entities/billing/model/billing.types";
import type {
	Workspace,
	WorkspaceMembershipType,
} from "@/entities/workspace/model/workspace.types";
import { InviteWorkspaceMembersDialog } from "@/features/workspace-invite/ui/InviteWorkspaceMembersDialog";
import { BillingDialog, useBillingDialog } from "@/features/workspace-billing";
import { CreateWorkspaceDialog } from "@/features/workspace-create";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/widgets/workspace-sidebar/ui/sidebar";

interface TeamSwitcherProps {
	workspaces: Workspace[];
	currentWorkspaceId?: string;
	subscription?: WorkspaceSubscription;
	membershipType?: WorkspaceMembershipType;

	canInviteMembers?: boolean;
	canUpdateMemberRole?: boolean;
	canRemoveMember?: boolean;

	user: {
		id?: string;
		email: string;
	};

	onWorkspaceSelect?: (workspaceId: string) => void;
}
export function TeamSwitcher({
	workspaces,
	currentWorkspaceId,
	subscription,
	membershipType,
	user,
	canInviteMembers = false,
	canUpdateMemberRole = false,
	canRemoveMember = false,
	onWorkspaceSelect,
}: TeamSwitcherProps) {
	const t = useTranslations("sidebar.switcher");
	const router = useRouter();
	const logout = useLogout();
	const setSettingsOpen = useSettingsDialog((state) => state.setOpen);
	const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false);
	const [createDialogOpen, setCreateDialogOpen] = React.useState(false);

	// Dialogs open after the menu closes, so focus doesn't return to the trigger.
	const pendingDialog = React.useRef<"settings" | "billing" | "create" | null>(null);
	const setBillingOpen = useBillingDialog((state) => state.setOpen);
	const isMember = membershipType === "MEMBER";
	const isGuest = membershipType === "GUEST";

	const activeWorkspace =
		workspaces.find((workspace) => workspace.id === currentWorkspaceId) ??
		workspaces[0];

	const canOpenSettings = isMember || isGuest || !activeWorkspace;

	const activeSubscription =
		activeWorkspace && subscription?.workspaceId === activeWorkspace.id
			? subscription
			: undefined;
	const canUpgrade = activeSubscription?.plan.code === "FREE";

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<SidebarMenuButton
							data-tour='workspace-menu'
							className='flex w-full items-center justify-between px-1.5'
						>
							<div className='flex min-w-0 items-center gap-2'>
								{activeWorkspace ? (
									<WorkspaceIcon
										name={activeWorkspace.name}
										icon={activeWorkspace.icon}
									/>
								) : (
									<CircleUser className='size-4 shrink-0 text-muted-foreground' />
								)}

								<span className='truncate font-semibold'>
									{activeWorkspace?.name ?? user.email}
								</span>
							</div>

							<ChevronDown className='size-3.5 text-faint' />
						</SidebarMenuButton>
					</DropdownMenuTrigger>

					<DropdownMenuContent
						className='w-80 overflow-hidden rounded-lg p-0'
						align='start'
						side='bottom'
						sideOffset={6}
						onCloseAutoFocus={(event) => {
							const pending = pendingDialog.current;
							if (!pending) return;
							event.preventDefault();
							pendingDialog.current = null;

							if (pending === "billing") setBillingOpen(true);
							else if (pending === "create") setCreateDialogOpen(true);
							else setSettingsOpen(true);
						}}
					>
						{/* Current workspace */}
						{activeWorkspace && (
							<>
								<div className='p-2'>
									<div className='flex items-center gap-3 px-2 py-1.5'>
										<WorkspaceIcon
											name={activeWorkspace.name}
											icon={activeWorkspace.icon}
											size='lg'
										/>

										<div className='min-w-0'>
											<div className='truncate text-sm font-medium'>
												{activeWorkspace.name}
											</div>

											<div className='text-xs text-muted-foreground'>
												{activeSubscription
													? t("plan", { name: activeSubscription.plan.name })
													: isGuest
														? t("guest")
														: t("workspace")}
											</div>
										</div>
									</div>
								</div>

								<DropdownMenuSeparator className='my-0' />
							</>
						)}

						{/* Workspace actions */}
						{(canUpgrade || canOpenSettings) && (
							<>
								<div className='p-1'>
									{canUpgrade && (
										<DropdownMenuItem
											className='cursor-pointer gap-2 p-2 text-primary focus:text-primary'
											onSelect={() => {
												pendingDialog.current = "billing";
											}}
										>
											<ArrowUpCircle className='size-4' />
											{t("upgrade")}
										</DropdownMenuItem>
									)}

									{canOpenSettings && (
										<DropdownMenuItem
											className='gap-2 p-2'
											onSelect={() => {
												pendingDialog.current = "settings";
											}}
										>
											<SettingsIcon className='size-4' />
											{t("settings")}
										</DropdownMenuItem>
									)}

									{isMember && (
										<>

											{canInviteMembers && (
												<DropdownMenuItem
													data-tour='workspace-invite'
													className='gap-2 p-2'
													onSelect={() =>
														setInviteDialogOpen(true)
													}
												>
													<Mail className='size-4' />
													{t("inviteMembers")}
												</DropdownMenuItem>
											)}

											<DropdownMenuItem className='gap-2 p-2'>
												<UserPlus className='size-4' />
												{t("addAccount")}
											</DropdownMenuItem>
										</>
									)}
								</div>

								<DropdownMenuSeparator className='my-0' />
							</>
						)}

						{/* Account */}
						<DropdownMenuLabel className='px-3 py-2 text-xs font-normal text-muted-foreground'>
							{user.email}
						</DropdownMenuLabel>

						{/* Workspace list */}
						<div className='p-1'>
							{workspaces.map((workspace) => {
								const isActive =
									workspace.id === activeWorkspace?.id;

								return (
									<DropdownMenuItem
										key={workspace.id}
										className='flex cursor-pointer items-center gap-2 p-2'
										onSelect={() => {
											onWorkspaceSelect?.(workspace.id);
										}}
									>
										<WorkspaceIcon
											name={workspace.name}
											icon={workspace.icon}
										/>

										<span className='min-w-0 flex-1 truncate'>
											{workspace.name}
										</span>

										{workspace.membershipType === "GUEST" && (
											<Badge
												variant='secondary'
												className='text-muted-foreground'
											>
												{t("guest")}
											</Badge>
										)}

										{isActive && (
											<Check className='size-4' />
										)}
									</DropdownMenuItem>
								);
							})}

							<DropdownMenuItem
								className='gap-2 p-2 text-primary focus:text-primary'
								onSelect={() => {
									pendingDialog.current = "create";
								}}
							>
								<Plus className='size-4' />
								{t("newWorkspace")}
							</DropdownMenuItem>
						</div>

						<DropdownMenuSeparator className='my-0' />

						<div className='p-1'>
							<DropdownMenuItem
								className='cursor-pointer gap-2 p-2'
								onSelect={() => router.push("/creator")}
							>
								<Store className='size-4' />
								<div className='flex min-w-0 flex-col'>
									<span>{t("creatorStudio")}</span>
									<span className='text-xs text-muted-foreground'>
										{t("manageTemplates")}
									</span>
								</div>
							</DropdownMenuItem>
						</div>

						<DropdownMenuSeparator className='my-0' />

						<div className='p-1'>
							<DropdownMenuItem
								className='gap-2 p-2'
								disabled={logout.isPending}
								onSelect={() => logout.mutate()}
							>
								<LogOut className='size-4' />
								{t("logOut")}
							</DropdownMenuItem>
						</div>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>

			{/* Always mounted so ?upgrade=1 links work on any plan. */}
			{activeWorkspace && (
				<BillingDialog
					workspaceId={activeWorkspace.id}
					workspaceName={activeWorkspace.name}
					subscription={activeSubscription}
				/>
			)}
			{canOpenSettings && (
				<SettingsDialog
					workspaceId={activeWorkspace?.id ?? ""}
					currentUserId={user.id ?? ""}
					canInviteMembers={canInviteMembers}
					canUpdateMemberRole={canUpdateMemberRole}
					canRemoveMember={canRemoveMember}
					personalOnly={!isMember}
				/>
			)}
			<CreateWorkspaceDialog
				open={createDialogOpen}
				onOpenChange={setCreateDialogOpen}
			/>
			{isMember && activeWorkspace && (
				<InviteWorkspaceMembersDialog
					open={inviteDialogOpen}
					onOpenChange={setInviteDialogOpen}
					workspaceId={activeWorkspace.id}
				/>
			)}
		</SidebarMenu>
	);
}

function WorkspaceIcon({
	name,
	icon,
	size = "sm",
}: {
	name: string;
	icon?: string | null;
	size?: "sm" | "lg";
}) {
	return (
		<div
			role='img'
			aria-label={`${name} workspace`}
			className={
				size === "lg"
					? "flex size-9 shrink-0 items-center justify-center rounded-md border bg-background text-lg"
					: "flex size-5 shrink-0 items-center justify-center rounded text-xs"
			}
		>
			{icon || "🏠"}
		</div>
	);
}
