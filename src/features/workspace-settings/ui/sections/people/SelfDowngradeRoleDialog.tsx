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

interface SelfDowngradeRoleDialogProps {
	open: boolean;
	isSubmitting: boolean;
	errorMessage?: string;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}

export function SelfDowngradeRoleDialog({
	open,
	isSubmitting,
	errorMessage,
	onOpenChange,
	onConfirm,
}: SelfDowngradeRoleDialogProps) {
	const t = useTranslations("settings.people");
	const tCommon = useTranslations("common");
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("downgradeTitle")}</AlertDialogTitle>
					<AlertDialogDescription>
						{t("downgradeDescription")}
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
						{isSubmitting ? t("downgrading") : t("downgradeToMember")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
