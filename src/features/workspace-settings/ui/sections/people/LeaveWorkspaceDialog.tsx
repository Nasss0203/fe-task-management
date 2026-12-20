import { useTranslations } from "next-intl";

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

interface LeaveWorkspaceDialogProps {
	open: boolean;
	isLastOwner: boolean;
	isSubmitting: boolean;
	errorMessage?: string;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}

export function LeaveWorkspaceDialog({
	open,
	isLastOwner,
	isSubmitting,
	errorMessage,
	onOpenChange,
	onConfirm,
}: LeaveWorkspaceDialogProps) {
	const t = useTranslations("settings.people");
	const tCommon = useTranslations("common");
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{isLastOwner ? t("leaveDeleteTitle") : t("leaveTitle")}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{isLastOwner
							? t("lastOwnerDescription")
							: t("leaveDescription")}
					</AlertDialogDescription>
					{errorMessage ? (
						<p role='alert' className='text-sm text-destructive'>
							{errorMessage}
						</p>
					) : null}
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isSubmitting}>{tCommon("cancel")}</AlertDialogCancel>
					<AlertDialogAction
						variant='destructive'
						disabled={isSubmitting}
						onClick={(event) => {
							event.preventDefault();
							onConfirm();
						}}
					>
						{isSubmitting
							? t("leaving")
							: isLastOwner
								? t("leaveAndDelete")
								: t("leaveWorkspace")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
