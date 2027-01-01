"use client";

import { useTranslations } from "next-intl";

import type { Page } from "@/entities/page/model/page.types";

import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

import {
	MovePagePicker,
	type MoveTargetItemProps,
	type TeamspaceOption,
} from "./move-page-picker";

interface MovePageDialogProps {
	page: Page;
	pages: Page[];
	teamspaces: TeamspaceOption[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

function MoveTargetButton({
	disabled,
	onSelect,
	children,
}: MoveTargetItemProps) {
	return (
		<button
			type='button'
			disabled={disabled}
			onClick={onSelect}
			className='flex min-h-10 w-full items-center gap-[9px] rounded-[5px] px-2 text-left text-sm outline-hidden hover:bg-accent focus-visible:bg-accent disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'
		>
			{children}
		</button>
	);
}

export function MovePageDialog({
	page,
	pages,
	teamspaces,
	open,
	onOpenChange,
}: MovePageDialogProps) {
	const t = useTranslations("pageActions");

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				aria-describedby={undefined}
				className='flex h-[500px] max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0'
			>
				<DialogHeader className='shrink-0 px-4 pt-3.5 text-left'>
					<DialogTitle className='text-base'>{t("moveTo")}</DialogTitle>
				</DialogHeader>

				<MovePagePicker
					page={page}
					pages={pages}
					teamspaces={teamspaces}
					item={MoveTargetButton}
					onMoved={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}
