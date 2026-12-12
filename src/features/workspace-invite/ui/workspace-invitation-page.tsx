"use client";

import axios from "axios";
import { CheckCircle2, Link2Off, UserPlus, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import {
	useAcceptWorkspaceInvite,
	useDeclineWorkspaceInvite,
} from "@/entities/workspace-invite/model/workspace-invite.mutations";
import { isPlanLimitError } from "@/features/workspace-billing";
import { Button } from "@/shared/ui/button";

const INVITE_TOKEN_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UNAVAILABLE_REASONS = {
	400: "noLongerValid",
	403: "wrongAccount",
	404: "notFound",
} as const;

function getUnavailableReason(error: unknown) {
	if (!axios.isAxiosError(error) || isPlanLimitError(error)) {
		return null;
	}

	const status = error.response?.status;

	return status === 400 || status === 403 || status === 404
		? UNAVAILABLE_REASONS[status]
		: null;
}

export function WorkspaceInvitationPage() {
	const t = useTranslations("workspaceInvitation");
	const token = useSearchParams().get("token") ?? "";

	const acceptMutation = useAcceptWorkspaceInvite();
	const declineMutation = useDeclineWorkspaceInvite();

	if (!INVITE_TOKEN_PATTERN.test(token)) {
		return (
			<InvitationCard
				icon={<Link2Off className='size-5 text-muted-foreground' />}
				title={t("invalidTitle")}
				description={t("invalidDescription")}
			/>
		);
	}

	if (acceptMutation.isSuccess) {
		return (
			<InvitationCard
				icon={
					<CheckCircle2 className='size-5 text-emerald-600 dark:text-emerald-400' />
				}
				title={t("acceptedTitle")}
				description={t("acceptedDescription")}
			/>
		);
	}

	if (declineMutation.isSuccess) {
		return (
			<InvitationCard
				icon={<XCircle className='size-5 text-muted-foreground' />}
				title={t("declinedTitle")}
				description={t("declinedDescription")}
			/>
		);
	}

	const error = acceptMutation.error ?? declineMutation.error;
	const unavailableReason = getUnavailableReason(error);

	if (unavailableReason) {
		return (
			<InvitationCard
				icon={<Link2Off className='size-5 text-muted-foreground' />}
				title={t("unavailableTitle")}
				description={t(unavailableReason)}
			/>
		);
	}

	const isBusy = acceptMutation.isPending || declineMutation.isPending;

	const handleAccept = () => {
		declineMutation.reset();
		acceptMutation.mutate({ token });
	};

	const handleDecline = () => {
		acceptMutation.reset();
		declineMutation.mutate({ token });
	};

	return (
		<InvitationCard
			icon={<UserPlus className='size-5 text-foreground' />}
			title={t("title")}
			description={t("description")}
			error={error ? t("failed") : undefined}
			actions={
				<div className='flex w-full gap-2'>
					<Button className='flex-1' disabled={isBusy} onClick={handleAccept}>
						{acceptMutation.isPending ? t("accepting") : t("accept")}
					</Button>
					<Button
						variant='outline'
						className='flex-1'
						disabled={isBusy}
						onClick={handleDecline}
					>
						{declineMutation.isPending ? t("declining") : t("decline")}
					</Button>
				</div>
			}
		/>
	);
}

interface InvitationCardProps {
	icon: ReactNode;
	title: string;
	description: string;
	error?: string;
	actions?: ReactNode;
}

function InvitationCard({
	icon,
	title,
	description,
	error,
	actions,
}: InvitationCardProps) {
	const t = useTranslations("workspaceInvitation");

	return (
		<div className='mx-auto flex w-full max-w-sm flex-col items-center gap-4 px-4 pt-12 text-center'>
			<span className='flex size-12 items-center justify-center rounded-xl border border-border bg-secondary/60'>
				{icon}
			</span>

			<div role='status' className='flex flex-col gap-1'>
				<h1 className='text-xl font-semibold tracking-tight'>{title}</h1>
				<p className='text-sm text-muted-foreground'>{description}</p>
			</div>

			{error && (
				<p
					role='alert'
					className='w-full rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive'
				>
					{error}
				</p>
			)}

			{actions}

			<Button asChild variant='ghost' size='sm' className='text-muted-foreground'>
				<Link href='/dashboard'>{t("goToDashboard")}</Link>
			</Button>
		</div>
	);
}
