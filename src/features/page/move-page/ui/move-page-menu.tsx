"use client";

import { MoveRight } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Page } from "@/entities/page/model/page.types";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
	DropdownMenuItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
} from "@/shared/ui/dropdown-menu";

import {
	MovePagePicker,
	type MoveTargetItemProps,
	type TeamspaceOption,
} from "./move-page-picker";

interface MovePageMenuProps {
	page: Page;
	pages: Page[];
	teamspaces: TeamspaceOption[];
	onOpenDialog: () => void;
	onMoved?: () => void;
}

function MoveTargetMenuItem({
	disabled,
	onSelect,
	children,
}: MoveTargetItemProps) {
	return (
		<DropdownMenuItem
			disabled={disabled}
			onSelect={(event) => {
				event.preventDefault();
				onSelect();
			}}
		>
			{children}
		</DropdownMenuItem>
	);
}

export function MovePageMenu({
	page,
	pages,
	teamspaces,
	onOpenDialog,
	onMoved,
}: MovePageMenuProps) {
	const t = useTranslations("pageActions");
	const isMobile = useIsMobile();

	if (isMobile) {
		return (
			<DropdownMenuItem onSelect={onOpenDialog}>
				<MoveRight className='size-[15px]' />
				{t("moveTo")}
			</DropdownMenuItem>
		);
	}

	return (
		<DropdownMenuSub>
			<DropdownMenuSubTrigger>
				<MoveRight className='size-[15px]' />
				{t("moveTo")}
			</DropdownMenuSubTrigger>

			<DropdownMenuSubContent
				sideOffset={8}
				alignOffset={-4}
				collisionPadding={12}
				className={[
					"flex h-[500px] max-h-[var(--radix-dropdown-menu-content-available-height)]",
					"w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden",
					"rounded-xl bg-popover p-0 shadow-elevated",
				].join(" ")}
			>
				<MovePagePicker
					page={page}
					pages={pages}
					teamspaces={teamspaces}
					item={MoveTargetMenuItem}
					onMoved={onMoved}
				/>
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}
