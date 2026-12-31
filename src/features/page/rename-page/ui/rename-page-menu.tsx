"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { Page } from "@/entities/page/model/page.types";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
	DropdownMenuItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
} from "@/shared/ui/dropdown-menu";

import { RenamePageForm } from "./rename-page-form";

interface RenamePageMenuProps {
	page: Page;

	onOpenDialog: () => void;

	onRenamed?: () => void;
}

export function RenamePageMenu({
	page,
	onOpenDialog,
	onRenamed,
}: RenamePageMenuProps) {
	const t = useTranslations("pageActions");
	const isMobile = useIsMobile();
	const [open, setOpen] = useState(false);

	if (isMobile) {
		return (
			<DropdownMenuItem onSelect={onOpenDialog}>
				<Pencil className='size-[15px]' />
				{t("rename")}
			</DropdownMenuItem>
		);
	}

	return (
		<DropdownMenuSub open={open} onOpenChange={setOpen}>
			<DropdownMenuSubTrigger>
				<Pencil className='size-[15px]' />
				{t("rename")}
			</DropdownMenuSubTrigger>

			<DropdownMenuSubContent
				sideOffset={4}
				alignOffset={-4}
				className='w-[280px] rounded-xl p-1.5 shadow-elevated'
			>
				<RenamePageForm
					page={page}
					onDone={() => {
						setOpen(false);
						onRenamed?.();
					}}
					onCancel={() => setOpen(false)}
				/>
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}
