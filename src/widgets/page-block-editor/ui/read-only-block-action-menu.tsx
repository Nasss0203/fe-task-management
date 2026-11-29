"use client";

import { useTranslations } from "next-intl";
import { Code2, GripVertical, Link, MessageSquare } from "lucide-react";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";

import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { getText } from "./page-block-action-menu";

interface ReadOnlyBlockActionMenuProps {
	block: PageBlockNode;
	onComment: () => void;
}

export function ReadOnlyBlockActionMenu({
	block,
	onComment,
}: ReadOnlyBlockActionMenuProps) {
	const t = useTranslations("blocks");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type='button'
					aria-label={t("actions")}
					variant='ghost'
					size='icon'
					className='size-7 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100'
				>
					<GripVertical className='size-4' />
				</Button>
			</DropdownMenuTrigger>

			<DropdownMenuContent side='bottom' align='start' className='w-56'>
				{block.type === PageBlockType.CODE && (
					<DropdownMenuItem
						onSelect={() => {
							void navigator.clipboard.writeText(getText(block));
						}}
					>
						<Code2 className='size-[15px]' />
						{t("copyCode")}
					</DropdownMenuItem>
				)}

				<DropdownMenuItem
					onSelect={() => {
						void navigator.clipboard.writeText(
							`${window.location.origin}/page/${block.page_id}#block-${block.id}`,
						);
					}}
				>
					<Link className='size-[15px]' />
					{t("copyLink")}
				</DropdownMenuItem>

				<DropdownMenuItem
					onSelect={() => {
						requestAnimationFrame(onComment);
					}}
				>
					<MessageSquare className='size-[15px]' />
					{t("comment")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
