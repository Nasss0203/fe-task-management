import { useTranslations } from "next-intl";

import type { WorkspacePerson } from "@/entities/workspace-member/model/workspace-member.types";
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

interface RemoveWorkspaceMemberDialogProps {
	open: boolean;
	person: WorkspacePerson | null;
	isSubmitting: boolean;
	errorMessage?: string;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}

export function RemoveWorkspaceMemberDialog({
	open,
	person,
	isSubmitting,
	errorMessage,
	onOpenChange,
	onConfirm,
}: RemoveWorkspaceMemberDialogProps) {
	const t = useTranslations("settings.people");
	const tCommon = useTranslations("common");
	const displayName = person
		? person.full_name.trim() || person.email
		: t("thisPerson");

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
					<AlertDialogDescription>
						{t("removeDescription", { name: displayName })}
						{person?.role_name === "OWNER"
							? t("removeOwnerNote")
							: null}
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
						{isSubmitting ? t("removing") : t("removeMember")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
