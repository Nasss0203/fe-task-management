"use client";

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
import { Button } from "@/shared/ui/button";

interface DeletePagePermanentlyDialogProps {
	item: { kind: "page" | "database"; title: string } | null;

	open: boolean;

	onOpenChange: (open: boolean) => void;

	onConfirm: () => void;

	isPending?: boolean;
}

export function DeletePagePermanentlyDialog({
	item,
	open,
	onOpenChange,
	onConfirm,
	isPending = false,
}: DeletePagePermanentlyDialogProps) {
	const t = useTranslations("trash");
	const tCommon = useTranslations("common");
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t("deleteTitle", { kind: item?.kind ?? "page" })}
					</AlertDialogTitle>

					<AlertDialogDescription>
						{t("deleteDescription", { title: item?.title || tCommon("untitled") })}
					</AlertDialogDescription>
				</AlertDialogHeader>

				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>
						{t("cancel")}
					</AlertDialogCancel>

					<AlertDialogAction disabled={isPending} asChild>
						<Button variant='destructive' onClick={onConfirm}>
							{isPending ? t("deleting") : t("deletePermanently")}
						</Button>
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
