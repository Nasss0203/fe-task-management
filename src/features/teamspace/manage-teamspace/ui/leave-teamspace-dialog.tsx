"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { useLeaveTeamspace } from "@/entities/teamspace/model/teamspace.mutations";
import type {
	Teamspace,
	TeamspaceMember,
} from "@/entities/teamspace/model/teamspace.types";
import {
	getApiErrorCode,
	getApiErrorMessage,
} from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/shared/ui/alert-dialog";

import { useTeamspaceManagement } from "../model/use-teamspace-management";
import { PersonIdentity } from "./person-identity";

const OWNER_TRANSFER_REQUIRED = "TEAMSPACE_OWNER_TRANSFER_REQUIRED";

interface LeaveTeamspaceDialogProps {
	teamspace: Teamspace;
	onClose: () => void;
}

function byJoinOrder(a: TeamspaceMember, b: TeamspaceMember) {
	return a.joinedAt.localeCompare(b.joinedAt) || a.id.localeCompare(b.id);
}

export function LeaveTeamspaceDialog({
	teamspace,
	onClose,
}: LeaveTeamspaceDialogProps) {
	const t = useTranslations("teamspace.leave");
	const tCommon = useTranslations("common");
	const { membersQuery, peopleQuery, peopleById, currentUserId } =
		useTeamspaceManagement(teamspace, true);

	const leaveMutation = useLeaveTeamspace();

	const [chosenOwnerId, setChosenOwnerId] = useState<string | null>(null);

	const members = membersQuery.data ?? [];

	const me = members.find(
		(member) =>
			peopleById.get(member.workspaceMemberId)?.user_id === currentUserId,
	);

	const others = members
		.filter((member) => member !== me)
		.sort(byJoinOrder);

	const mustChooseOwner =
		me?.roleName === "OWNER" &&
		others.length > 0 &&
		!others.some((member) => member.roleName === "OWNER");

	const isLastMember = Boolean(me) && others.length === 0;

	const newOwnerId = mustChooseOwner
		? (chosenOwnerId ?? others[0]?.id)
		: undefined;

	const isLoading = membersQuery.isLoading || peopleQuery.isLoading;

	const description = mustChooseOwner
		? t("mustChooseOwner", { name: teamspace.name })
		: isLastMember
			? t("lastMember", { name: teamspace.name })
			: t("loseAccess", { name: teamspace.name });

	const confirmLabel = mustChooseOwner
		? t("transferAndLeave")
		: isLastMember
			? t("leaveAndArchive")
			: t("leave");

	const handleLeave = () => {
		leaveMutation.mutate(
			{ teamspaceId: teamspace.id, newOwnerMemberId: newOwnerId },
			{
				onSuccess: () => {
					toast.success(t("left", { name: teamspace.name }));
					onClose();
				},
				onError: (error) => {
					if (getApiErrorCode(error) === OWNER_TRANSFER_REQUIRED) {
						toast.error(t("chooseOwnerFirst"));
						return;
					}

					toast.error(
						getApiErrorMessage(error, t("failed")),
					);
					onClose();
				},
			},
		);
	};

	return (
		<AlertDialog open onOpenChange={(open) => !open && onClose()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("title")}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>

				{mustChooseOwner && (
					<div
						role='radiogroup'
						aria-label={t("newOwner")}
						className='flex max-h-60 flex-col gap-0.5 overflow-y-auto rounded-md border p-1'
					>
						{others.map((member) => {
							const selected = member.id === newOwnerId;

							return (
								<button
									key={member.id}
									type='button'
									role='radio'
									aria-checked={selected}
									className={cn(
										"flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent",
										selected && "bg-accent",
									)}
									onClick={() => setChosenOwnerId(member.id)}
								>
									<PersonIdentity
										person={peopleById.get(member.workspaceMemberId)}
									/>
									{selected && <Check className='size-4 shrink-0' />}
								</button>
							);
						})}
					</div>
				)}

				<AlertDialogFooter>
					<AlertDialogCancel disabled={leaveMutation.isPending}>
						{tCommon("cancel")}
					</AlertDialogCancel>

					<AlertDialogAction
						variant='destructive'
						disabled={isLoading || leaveMutation.isPending}
						onClick={(event) => {
							event.preventDefault();
							handleLeave();
						}}
					>
						{leaveMutation.isPending ? t("leaving") : confirmLabel}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
