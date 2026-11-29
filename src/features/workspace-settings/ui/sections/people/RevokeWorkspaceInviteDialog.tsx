import { useTranslations } from "next-intl";

import type { PendingWorkspaceInvite } from "@/entities/workspace-invite/model/workspace-invite.types";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/shared/ui/alert-dialog";

interface RevokeWorkspaceInviteDialogProps {
	invite: PendingWorkspaceInvite | null;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}

export function RevokeWorkspaceInviteDialog({ invite, onOpenChange, onConfirm }: RevokeWorkspaceInviteDialogProps) {
	const t = useTranslations("settings.people");
	const tCommon = useTranslations("common");
	return (
		<AlertDialog open={invite !== null} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("revokeTitle")}</AlertDialogTitle>
					<AlertDialogDescription>{t("revokeDescription", { email: invite?.email ?? t("thisEmail") })}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
					<AlertDialogAction variant='destructive' onClick={onConfirm}>{t("revokeInvitation")}</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
