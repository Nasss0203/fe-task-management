"use client";

import { useTranslations } from "next-intl";
import {
	useAcceptPageShareInvitation,
	useRejectPageShareInvitation,
} from "@/entities/page-share/model/page-share.mutations";
import type {
	PageShareAccessLevel,
	ResolvedPageShareInvitation,
} from "@/entities/page-share/model/page-share.types";
import { Button } from "@/shared/ui/button";

interface PageShareInvitationGateProps {
	token: string;
	invitation: ResolvedPageShareInvitation;
	isCheckingAccess: boolean;
	onCheckAccess: () => void;
}

export function PageShareInvitationGate({
	token,
	invitation,
	isCheckingAccess,
	onCheckAccess,
}: PageShareInvitationGateProps) {
	const t = useTranslations("shareInvitation");
	const acceptInvitation = useAcceptPageShareInvitation(token);
	const rejectInvitation = useRejectPageShareInvitation(token);
	const isBusy = acceptInvitation.isPending || rejectInvitation.isPending;
	const isAccepted =
		invitation.status === "ACCEPTED" || acceptInvitation.isSuccess;
	const isRejected =
		invitation.status === "REJECTED" || rejectInvitation.isSuccess;
	const isPending = invitation.status === "PENDING" && !isAccepted && !isRejected;

	const handleAccept = () => {
		if (!isPending || isBusy) return;
		rejectInvitation.reset();
		acceptInvitation.mutate();
	};

	const handleReject = () => {
		if (!isPending || isBusy) return;
		acceptInvitation.reset();
		rejectInvitation.mutate();
	};

	return (
		<div className='flex min-h-screen items-center justify-center p-6'>
			<div className='w-full max-w-md space-y-4 rounded-xl border p-6 text-center'>
				<h1 className='text-xl font-semibold'>
					{isRejected
						? t("declinedTitle")
						: isAccepted
							? t("acceptedTitle")
							: t("title")}
				</h1>

				{isRejected ? (
					<p role='status' className='text-sm text-muted-foreground'>
						{t("declined")}
					</p>
				) : isAccepted ? (
					<>
						<p role='status' className='text-sm text-muted-foreground'>
							{isCheckingAccess || isBusy
								? t("checking")
								: t("notReady")}
						</p>
						<Button
							type='button'
							disabled={isCheckingAccess || isBusy}
							onClick={onCheckAccess}
						>
							{t("check")}
						</Button>
					</>
				) : (
					<>
						<p className='text-sm text-muted-foreground'>
							{t("access")} {t(`levels.${invitation.accessLevel}`)}
						</p>
						{acceptInvitation.isError && (
							<p role='alert' className='text-sm text-destructive'>
								{t("acceptFailed")}
							</p>
						)}
						{rejectInvitation.isError && (
							<p role='alert' className='text-sm text-destructive'>
								{t("rejectFailed")}
							</p>
						)}
						<div className='flex justify-center gap-2'>
							<Button
								type='button'
								disabled={isBusy}
								onClick={handleAccept}
							>
								{acceptInvitation.isPending ? t("accepting") : t("accept")}
							</Button>
							<Button
								type='button'
								variant='outline'
								disabled={isBusy}
								onClick={handleReject}
							>
								{rejectInvitation.isPending ? t("rejecting") : t("reject")}
							</Button>
						</div>
					</>
				)}
			</div>
		</div>
	);
}
