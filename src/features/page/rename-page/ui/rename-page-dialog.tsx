"use client";

import { useTranslations } from "next-intl";

import type { Page } from "@/entities/page/model/page.types";

import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

import { RenamePageForm } from "./rename-page-form";

interface RenamePageDialogProps {
	page: Page;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function RenamePageDialog({
	page,
	open,
	onOpenChange,
}: RenamePageDialogProps) {
	const t = useTranslations("pageActions");
	const close = () => onOpenChange(false);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent aria-describedby={undefined} className='gap-3 p-4'>
				<DialogHeader className='text-left'>
					<DialogTitle className='text-base'>{t("rename")}</DialogTitle>
				</DialogHeader>

				<RenamePageForm page={page} onDone={close} onCancel={close} />
			</DialogContent>
		</Dialog>
	);
}
