"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useRequestEditAccess } from "@/entities/page-access-request/model/page-access-request.mutations";
import { useMyPageAccessRequest } from "@/entities/page-access-request/model/page-access-request.queries";
import type { EditAccessSource } from "@/entities/page-access-request/model/page-access-request.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

interface PublicEditAccessDialogProps {
	pageId: string;
	/** Site đã publish hoặc link share (trang /share/:token). */
	source: EditAccessSource;
	authenticated: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function PublicEditAccessDialog({
	pageId,
	source,
	authenticated,
	open,
	onOpenChange,
}: PublicEditAccessDialogProps) {
	const t = useTranslations("publicSite.editAccess");
	const myRequestQuery = useMyPageAccessRequest(pageId, open && authenticated);
	const requestMutation = useRequestEditAccess(pageId, source);
	const pending = Boolean(myRequestQuery.data);

	const handleRequest = () => {
		requestMutation.mutate(undefined, {
			onSuccess: () => toast.success(t("requested")),
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("requestFailed")),
				),
		});
	};

	const signInHref = `/sign-in?next=${encodeURIComponent(
		typeof window === "undefined"
			? "/"
			: window.location.pathname + window.location.search,
	)}`;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{!authenticated
							? t("signInTitle")
							: pending
								? t("requested")
								: t("request")}
					</DialogTitle>

					<DialogDescription>
						{!authenticated
							? t("signInDescription")
							: pending
								? t("pendingDescription")
								: t("description")}
					</DialogDescription>
				</DialogHeader>

				<DialogFooter>
					<Button variant='outline' onClick={() => onOpenChange(false)}>
						{pending ? t("close") : t("cancel")}
					</Button>

					{!authenticated ? (
						<Button asChild>
							<Link href={signInHref}>{t("signIn")}</Link>
						</Button>
					) : pending ? (
						<Button disabled>{t("requestSent")}</Button>
					) : (
						<Button
							disabled={myRequestQuery.isLoading || requestMutation.isPending}
							onClick={handleRequest}
						>
							{requestMutation.isPending
								? t("requesting")
								: t("request")}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
