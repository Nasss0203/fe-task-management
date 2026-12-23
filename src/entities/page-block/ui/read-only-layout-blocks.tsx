"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";

import { cn } from "@/shared/lib/utils";

import { getBlockColor } from "../lib/block-colors";
import { columnRatio } from "../lib/column-widths";
import {
	EmptyValue,
	getCalloutSurface,
	getContent,
	getString,
} from "./read-only-block-content";

interface LayoutBlock {
	id: string;
	content: unknown;
	style_config: Record<string, unknown> | null;
	is_open: boolean;
	children?: this[];
}

interface ReadOnlyLayoutBlockProps<Block> {
	block: Block;
	renderChild: (child: Block) => ReactNode;
}

export function ReadOnlySectionBlock<Block extends LayoutBlock>({
	block,
	renderChild,
}: ReadOnlyLayoutBlockProps<Block>) {
	const t = useTranslations("blocks");
	const [isOpen, setIsOpen] = useState(block.is_open);
	const title = getString(getContent(block), "title");
	const description = getString(getContent(block), "description");
	const children = block.children ?? [];
	const hasHeader = Boolean(title || description) || !block.is_open;

	return (
		<section
			aria-label={title || (hasHeader ? t("untitledSection") : undefined)}
			className={cn(
				"w-full rounded-lg px-3 py-2",
				!getBlockColor(block.style_config, "background_color") &&
					"border border-border/60",
				getCalloutSurface(block.style_config),
			)}
		>
			{hasHeader && (
				<button
					type='button'
					aria-expanded={isOpen}
					aria-controls={`section-children-${block.id}`}
					onClick={() => setIsOpen((current) => !current)}
					className='flex min-h-7 w-full items-center gap-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
				>
					<span className='flex size-7 shrink-0 items-center justify-center text-muted-foreground'>
						{isOpen ? (
							<ChevronDown className='size-4' />
						) : (
							<ChevronRight className='size-4' />
						)}
					</span>
					<span className='min-w-0 flex-1 text-base font-semibold leading-7'>
						{title || <EmptyValue>{t("untitledSection")}</EmptyValue>}
					</span>
					{!isOpen && children.length > 0 && (
						<span className='shrink-0 text-xs text-muted-foreground'>
							{children.length}{" "}
							{children.length === 1 ? "block" : "blocks"}
						</span>
					)}
				</button>
			)}

			{isOpen && (
				<div id={`section-children-${block.id}`}>
					{description && (
						<p className='ml-8 text-sm leading-6 text-muted-foreground'>
							{description}
						</p>
					)}
					<div className={hasHeader ? "ml-8 mt-1" : undefined}>
						{children.map(renderChild)}
					</div>
				</div>
			)}
		</section>
	);
}

/** Columns side by side (stacked on a phone), with no borders or handles. */
export function ReadOnlyColumnList<Block extends LayoutBlock>({
	block,
	renderChild,
}: ReadOnlyLayoutBlockProps<Block>) {
	const columns = block.children ?? [];

	return (
		<div className='flex w-full flex-col gap-x-8 md:flex-row'>
			{columns.map((column) => (
				<div
					key={column.id}
					className='min-w-0'
					style={{ flex: `${columnRatio(column, columns.length)} 1 0%` }}
				>
					{column.children?.map(renderChild)}
				</div>
			))}
		</div>
	);
}
