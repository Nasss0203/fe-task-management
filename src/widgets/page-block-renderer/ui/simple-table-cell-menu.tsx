"use client";

import {
	ArrowDown,
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	MoreHorizontal,
	Palette,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import type {
	BlockColor,
	BlockColorKey,
} from "@/entities/page-block/lib/block-colors";
import {
	getColumnCount,
	getLineRange,
	getSharedColor,
	type SimpleTable,
	type TableAxis,
	type TablePosition,
	type TableRange,
} from "@/entities/page-block/lib/simple-table";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { BlockColorOptions } from "@/widgets/page-block-editor/ui/block-color-menu";

const focusOnMount = (element: HTMLElement | null) => element?.focus();

interface SimpleTableCellMenuProps {
	table: SimpleTable;
	position: TablePosition;
	onColor: (
		range: TableRange,
		key: BlockColorKey,
		color: BlockColor | null,
	) => void;
	onMove: (axis: TableAxis, from: number, to: number) => void;
	onRemove: (axis: TableAxis, index: number) => void;
}

function MenuItem({
	icon,
	label,
	disabled,
	isDestructive,
	onSelect,
}: {
	icon: ReactNode;
	label: string;
	disabled?: boolean;
	isDestructive?: boolean;
	onSelect: () => void;
}) {
	return (
		<button
			type='button'
			disabled={disabled}
			onClick={onSelect}
			className={cn(
				"flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13.5px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
				isDestructive && "text-destructive",
			)}
		>
			{icon}
			<span>{label}</span>
		</button>
	);
}

export function SimpleTableCellMenu({
	table,
	position,
	onColor,
	onMove,
	onRemove,
}: SimpleTableCellMenuProps) {
	const t = useTranslations("blocks");
	const [open, setOpen] = useState(false);
	const [colorRange, setColorRange] = useState<TableRange | null>(null);
	const { row, column } = position;
	const lastRow = table.rows.length - 1;
	const lastColumn = getColumnCount(table) - 1;

	const changeOpen = (next: boolean) => {
		setOpen(next);
		if (next) setColorRange(null);
	};
	const run = (action: () => void) => () => {
		setOpen(false);
		action();
	};

	return (
		<Popover open={open} onOpenChange={changeOpen}>
			<PopoverTrigger asChild>
				<Button
					type='button'
					variant='ghost'
					size='icon'
					aria-label={t("table.cellMenu", { row: row + 1, column: column + 1 })}
					className='size-7 text-inherit'
				>
					<MoreHorizontal className='size-4' />
				</Button>
			</PopoverTrigger>

			<PopoverContent side='bottom' align='end' className='w-56 p-0'>
				{colorRange ? (
					<div ref={focusOnMount} tabIndex={-1} className='outline-none'>
						<BlockColorOptions
							getCurrent={(key) => getSharedColor(table, colorRange, key)}
							onSelect={(key, color) =>
								run(() => onColor(colorRange, key, color))()
							}
						/>
					</div>
				) : (
					<div className='p-1'>
						<MenuItem
							icon={<Palette />}
							label={t("table.colorCell")}
							onSelect={() => setColorRange({ from: position, to: position })}
						/>
						<MenuItem
							icon={<Palette />}
							label={t("table.colorRow")}
							onSelect={() => setColorRange(getLineRange(table, "row", row))}
						/>
						<MenuItem
							icon={<Palette />}
							label={t("table.colorColumn")}
							onSelect={() =>
								setColorRange(getLineRange(table, "column", column))
							}
						/>
						<div className='my-1 h-px bg-border' />
						<MenuItem
							icon={<ArrowUp />}
							label={t("table.moveUp")}
							disabled={row === 0}
							onSelect={run(() => onMove("row", row, row - 1))}
						/>
						<MenuItem
							icon={<ArrowDown />}
							label={t("table.moveDown")}
							disabled={row === lastRow}
							onSelect={run(() => onMove("row", row, row + 1))}
						/>
						<MenuItem
							icon={<ArrowLeft />}
							label={t("table.moveLeft")}
							disabled={column === 0}
							onSelect={run(() => onMove("column", column, column - 1))}
						/>
						<MenuItem
							icon={<ArrowRight />}
							label={t("table.moveRight")}
							disabled={column === lastColumn}
							onSelect={run(() => onMove("column", column, column + 1))}
						/>
						<div className='my-1 h-px bg-border' />
						<MenuItem
							icon={<Trash2 />}
							label={t("deleteRow")}
							disabled={lastRow === 0}
							isDestructive
							onSelect={run(() => onRemove("row", row))}
						/>
						<MenuItem
							icon={<Trash2 />}
							label={t("deleteColumn")}
							disabled={lastColumn === 0}
							isDestructive
							onSelect={run(() => onRemove("column", column))}
						/>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
