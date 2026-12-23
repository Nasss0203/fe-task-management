"use client";

import { useTranslations } from "next-intl";
import { type Ref, useId, useState } from "react";

import {
	type BlockColor,
	type BlockColorKey,
	isCustomColor,
} from "@/entities/page-block/lib/block-colors";
import {
	type CustomColor,
	isReadable,
	parseHexColor,
} from "@/entities/page-block/lib/custom-color";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

interface CustomColorFormProps {
	colorKey: BlockColorKey;
	current: BlockColor | null;
	otherColor: BlockColor | null;
	inputRef?: Ref<HTMLInputElement>;
	onPress?: () => void;
	onApply: (color: CustomColor) => void;
}

export function CustomColorForm({
	colorKey,
	current,
	otherColor,
	inputRef,
	onPress,
	onApply,
}: CustomColorFormProps) {
	const t = useTranslations("blockMenu");
	const messageId = useId();
	const saved = isCustomColor(current) ? current : "";
	const [draft, setDraft] = useState<string>(saved);
	const color = parseHexColor(draft);
	const isInvalid = draft !== "" && !color;
	const [text, background] =
		colorKey === "text_color" ? [color, otherColor] : [otherColor, color];
	const isHardToRead =
		isCustomColor(text) &&
		isCustomColor(background) &&
		!isReadable(text, background);
	const message = isInvalid
		? t("hexRule")
		: isHardToRead
			? t("hardToRead")
			: null;

	return (
		<form
			className='space-y-1.5 px-2 pt-1 pb-2'
			onMouseDown={(event) => {
				event.stopPropagation();
				onPress?.();
			}}
			onSubmit={(event) => {
				event.preventDefault();
				event.stopPropagation();
				if (color) onApply(color);
			}}
		>
			<p aria-hidden='true' className='text-xs text-muted-foreground'>
				{t("customColor")}
			</p>
			<div className='flex items-center gap-1.5'>
				<input
					type='color'
					aria-label={t("pickColor")}
					className='size-7 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5'
					value={color ?? "#000000"}
					onChange={(event) => setDraft(event.target.value)}
				/>
				<Input
					ref={inputRef}
					aria-label={t("customColor")}
					aria-invalid={isInvalid}
					aria-describedby={message ? messageId : undefined}
					className='h-7 min-w-0 flex-1 px-2 text-[13px]'
					maxLength={7}
					placeholder='#1a7f5a'
					spellCheck={false}
					value={draft}
					onChange={(event) => setDraft(event.target.value.trim())}
				/>
				<Button
					type='submit'
					size='sm'
					className='h-7 px-2'
					disabled={!color || color === saved}
				>
					{t("applyColor")}
				</Button>
			</div>
			{message && (
				<p
					id={messageId}
					role='alert'
					className={cn(
						"text-xs",
						isInvalid ? "text-destructive" : "text-muted-foreground",
					)}
				>
					{message}
				</p>
			)}
		</form>
	);
}
