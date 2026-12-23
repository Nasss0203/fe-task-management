import type { Ref } from "react";

import {
	type InlineRun,
	type InlineStyle,
	isStyled,
} from "@/entities/page-block/lib/inline-runs";
import { INLINE_COLOR_CLASSES } from "@/entities/page-block/ui/read-only-block-content";
import { cn } from "@/shared/lib/utils";

function getRunClassName(style: InlineStyle): string {
	const { text_color, background_color, link, mention, code, strike } = style;
	const isColored = Boolean(text_color || background_color);

	return cn(
		style.bold && "[-webkit-text-stroke:var(--inline-bold,0.4px)_currentColor]",
		style.italic && "italic",
		link && "underline underline-offset-2",
		strike && "line-through",
		link && strike && "[text-decoration-line:underline_line-through]",
		!isColored && link && "text-primary decoration-primary/50",
		!isColored && code && "text-destructive",
		text_color && INLINE_COLOR_CLASSES.text_color[text_color],
		mention && "text-ring",
		code && "bg-muted",
		background_color && INLINE_COLOR_CLASSES.background_color[background_color],
		mention && "bg-accent-soft",
		(code || mention || background_color) && "rounded-sm box-decoration-clone",
	);
}

export function InlineLayer({
	ref,
	runs,
	className,
}: {
	ref?: Ref<HTMLDivElement>;
	runs: InlineRun[];
	className?: string;
}) {
	return (
		<div
			ref={ref}
			aria-hidden='true'
			className={cn(
				"pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words",
				className,
			)}
		>
			{runs.map((run, index) =>
				isStyled(run) ? (
					<span key={index} className={getRunClassName(run.style)}>
						{run.text}
					</span>
				) : (
					run.text
				),
			)}
			{"\u200b"}
		</div>
	);
}
