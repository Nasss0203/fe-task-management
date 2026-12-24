"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactElement, useState } from "react";

import { Button } from "@/shared/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Skeleton } from "@/shared/ui/skeleton";

const EmojiPickerPanel = dynamic(() => import("./emoji-picker-panel"), {
	ssr: false,
	loading: () => <Skeleton className='mx-2 h-9' />,
});

interface EmojiIconPopoverProps {
	value: string | null | undefined;
	onSelect: (icon: string | null) => void;
	disabled?: boolean;
	align?: "start" | "end";
	children: ReactElement;
}

export function EmojiIconPopover({
	value,
	onSelect,
	disabled = false,
	align = "start",
	children,
}: EmojiIconPopoverProps) {
	const t = useTranslations("emojiPicker");
	const [open, setOpen] = useState(false);
	const current = value || null;

	const select = (icon: string | null) => {
		setOpen(false);
		if (icon !== current) onSelect(icon);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild disabled={disabled}>
				{children}
			</PopoverTrigger>
			<PopoverContent
				align={align}
				collisionPadding={8}
				aria-label={t("title")}
				className='flex h-[min(26rem,var(--radix-popover-content-available-height))] w-[344px] max-w-[calc(100vw-1rem)] flex-col p-0 pt-2'
			>
				<div className='flex h-7 shrink-0 items-center justify-between px-3 pb-1'>
					<span className='text-xs font-medium text-muted-foreground'>
						{t("title")}
					</span>
					{current && (
						<Button
							type='button'
							variant='ghost'
							size='xs'
							onClick={() => select(null)}
						>
							{t("remove")}
						</Button>
					)}
				</div>
				<div className='min-h-0 flex-1'>
					<EmojiPickerPanel onSelect={select} />
				</div>
			</PopoverContent>
		</Popover>
	);
}
