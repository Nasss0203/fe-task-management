"use client";

import { Archive, Check, Globe2, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
	useJoinTeamspace,
	useRestoreTeamspace,
} from "@/entities/teamspace/model/teamspace.mutations";
import {
	useArchivedTeamspaces,
	useDiscoverTeamspaces,
	usePrivateTeamspaceSummaries,
} from "@/entities/teamspace/model/teamspace.queries";
import type {
	DiscoverTeamspaceItem,
	Teamspace,
} from "@/entities/teamspace/model/teamspace.types";
import { useWorkspaceAccess } from "@/entities/workspace/model/workspace.queries";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";

interface BrowseTeamspacesDialogProps {
	workspaceId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/** Lists the workspace's open teamspaces so members can join them. */
export function BrowseTeamspacesDialog({
	workspaceId,
	open,
	onOpenChange,
}: BrowseTeamspacesDialogProps) {
	const t = useTranslations("teamspace.browse");
	const discoverQuery = useDiscoverTeamspaces(workspaceId, open);

	const joinMutation = useJoinTeamspace();

	const teamspaces = discoverQuery.data?.items ?? [];

	// Only teamspaces the user can restore (owners); empty for everyone else.
	const archivedQuery = useArchivedTeamspaces(workspaceId, open);
	const restoreMutation = useRestoreTeamspace();
	const archived = archivedQuery.data ?? [];

	const { data: access } = useWorkspaceAccess(workspaceId);
	const isWorkspaceOwner =
		access?.membership_type === "MEMBER" &&
		access.roles.includes("OWNER");
	const privateQuery = usePrivateTeamspaceSummaries(
		workspaceId,
		open && isWorkspaceOwner,
	);
	const privateTeamspaces = privateQuery.data ?? [];

	const handleRestore = (teamspace: Teamspace) => {
		restoreMutation.mutate(teamspace.id, {
			onSuccess: () => toast.success(t("restored", { name: teamspace.name })),
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("restoreFailed")),
				),
		});
	};

	const handleJoin = (teamspace: DiscoverTeamspaceItem) => {
		joinMutation.mutate(teamspace.id, {
			onSuccess: () => toast.success(t("joined", { name: teamspace.name })),
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("joinFailed")),
				),
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='flex max-h-[min(85vh,640px)] flex-col sm:max-w-lg'>
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>

					<DialogDescription>
						{t("description")}
					</DialogDescription>
				</DialogHeader>

				<div className='-mx-1 min-h-0 flex-1 overflow-y-auto px-1'>
					{discoverQuery.isLoading ? (
						<div className='flex flex-col gap-3 py-2' aria-busy='true'>
							<span className='sr-only'>{t("loading")}</span>
							<Skeleton className='h-12 w-full' />
							<Skeleton className='h-12 w-full' />
						</div>
					) : discoverQuery.isError ? (
						<p
							role='alert'
							className='py-8 text-center text-sm text-muted-foreground'
						>
							{t("loadFailed")}
						</p>
					) : teamspaces.length === 0 ? (
						<div className='flex flex-col items-center gap-2 py-10 text-center'>
							<span className='flex size-10 items-center justify-center rounded-xl bg-muted'>
								<Globe2 className='size-5 text-muted-foreground' />
							</span>

							<p className='text-sm font-medium'>{t("emptyTitle")}</p>

							<p className='max-w-xs text-xs text-muted-foreground'>
								{t("emptyDescription")}
							</p>
						</div>
					) : (
						<ul className='divide-y'>
							{teamspaces.map((teamspace) => {
								const isJoining =
									joinMutation.isPending &&
									joinMutation.variables === teamspace.id;

								return (
									<li
										key={teamspace.id}
										className='flex items-center gap-3 py-3'
									>
										<span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
											<Globe2 className='size-4' />
										</span>

										<div className='min-w-0 flex-1'>
											<p className='truncate text-sm font-medium'>
												{teamspace.name}
											</p>

											{teamspace.description && (
												<p className='line-clamp-2 text-xs text-muted-foreground'>
													{teamspace.description}
												</p>
											)}
										</div>

										{teamspace.isMember ? (
											<span className='inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground'>
												<Check className='size-3.5' />
												{t("joinedLabel")}
											</span>
										) : (
											<Button
												size='sm'
												className='h-8 shrink-0'
												disabled={joinMutation.isPending}
												onClick={() => handleJoin(teamspace)}
											>
												{isJoining ? t("joining") : t("join")}
											</Button>
										)}
									</li>
								);
							})}
						</ul>
					)}

					{privateTeamspaces.length > 0 && (
						<section className='mt-4 border-t pt-4'>
							<h3 className='mb-1 text-xs font-medium text-muted-foreground'>
								{t("private")}
							</h3>

							<p className='mb-1 text-xs text-muted-foreground'>
								{t("privateDescription")}
							</p>

							<ul className='divide-y'>
								{privateTeamspaces.map((teamspace) => (
									<li
										key={teamspace.id}
										className='flex items-center gap-3 py-3'
									>
										<span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground'>
											<Lock className='size-4' />
										</span>

										<div className='min-w-0 flex-1'>
											<p className='truncate text-sm font-medium'>
												{teamspace.icon && (
													<span aria-hidden='true'>{teamspace.icon} </span>
												)}
												{teamspace.name}
											</p>

											<p className='truncate text-xs text-muted-foreground'>
												{teamspace.ownerNames.length > 0
													? t("owners", { names: teamspace.ownerNames.join(", ") })
													: t("noOwner")}
												{` · ${t("memberCount", { count: teamspace.memberCount })}`}
											</p>
										</div>

										<span className='shrink-0 text-xs text-muted-foreground'>
											{t("inviteOnly")}
										</span>
									</li>
								))}
							</ul>
						</section>
					)}

					{archived.length > 0 && (
						<section className='mt-4 border-t pt-4'>
							<h3 className='mb-1 text-xs font-medium text-muted-foreground'>
								{t("archived")}
							</h3>

							<ul className='divide-y'>
								{archived.map((teamspace) => {
									const isRestoring =
										restoreMutation.isPending &&
										restoreMutation.variables === teamspace.id;

									return (
										<li
											key={teamspace.id}
											className='flex items-center gap-3 py-3'
										>
											<span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground'>
												<Archive className='size-4' />
											</span>

											<p className='min-w-0 flex-1 truncate text-sm font-medium'>
												<span aria-hidden='true'>
													{teamspace.icon || "🏠"}{" "}
												</span>
												{teamspace.name}
											</p>

											<Button
												size='sm'
												variant='outline'
												className='h-8 shrink-0'
												disabled={restoreMutation.isPending}
												onClick={() => handleRestore(teamspace)}
											>
												{isRestoring ? t("restoring") : t("restore")}
											</Button>
										</li>
									);
								})}
							</ul>
						</section>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
