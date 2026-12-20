"use client";

import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { Notification } from "@/entities/notification/model/notification.types";
import { useReviewPageEditRequest } from "@/entities/page-edit-request/model/page-edit-request.mutations";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";

import {
	NotificationItemShell,
	NotificationStatusPill,
} from "./notification-item-shell";

interface PageEditRequestNotificationProps {
	notification: Notification;

	isMarkingRead?: boolean;

	onRead: (notification: Notification) => void;
}

export function PageEditRequestNotification({
	notification,
	isMarkingRead = false,
	onRead,
}: PageEditRequestNotificationProps) {
	const t = useTranslations("notifications");
	const reviewMutation = useReviewPageEditRequest();

	const editRequestId =
		typeof notification.metadata?.editRequestId === "string"
			? notification.metadata.editRequestId
			: null;

	const status = notification.metadata?.status;

	const canReview = status === "PENDING" && Boolean(editRequestId);

	const handleReview = (decision: "approve" | "reject") => {
		if (!editRequestId || !canReview || reviewMutation.isPending) {
			return;
		}

		reviewMutation.mutate(
			{ requestId: editRequestId, decision },
			{
				onSuccess: () => {
					if (notification.readAt === null) {
						onRead(notification);
					}
				},
				onError: (error) =>
					toast.error(
						getApiErrorMessage(error, t("reviewFailed")),
					),
			},
		);
	};

	const reviewing = reviewMutation.isPending
		? reviewMutation.variables?.decision
		: null;

	return (
		<NotificationItemShell
			notification={notification}
			icon={KeyRound}
			tone='page'
			description={
				notification.message ?? t("requestedEditAccess")
			}
			isMarkingRead={isMarkingRead}
			onRead={onRead}
		>
			{canReview && (
				<div className='mt-2 flex items-center gap-1.5'>
					<Button
						type='button'
						size='sm'
						className='px-2.5'
						disabled={reviewMutation.isPending}
						onClick={() => handleReview("approve")}
					>
						{reviewing === "approve" ? t("approving") : t("allowEditing")}
					</Button>

					<Button
						type='button'
						size='sm'
						variant='outline'
						className='px-2.5'
						disabled={reviewMutation.isPending}
						onClick={() => handleReview("reject")}
					>
						{reviewing === "reject" ? t("rejecting") : t("reject")}
					</Button>
				</div>
			)}

			{status === "APPROVED" && (
				<NotificationStatusPill tone='success' icon={CheckCircle2}>
					{t("approved")} · {t("accessLevels.EDITOR")}
				</NotificationStatusPill>
			)}

			{status === "REJECTED" && (
				<NotificationStatusPill tone='danger' icon={XCircle}>
					{t("rejected")}
				</NotificationStatusPill>
			)}
		</NotificationItemShell>
	);
}
