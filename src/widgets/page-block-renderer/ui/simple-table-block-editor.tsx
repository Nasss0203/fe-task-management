"use client";

import { useTranslations } from "next-intl";
import {
	Check,
	Eraser,
	GripHorizontal,
	GripVertical,
	Palette,
	Plus,
	Settings2,
	SquareDashedMousePointer,
} from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import type {
	BlockColor,
	BlockColorKey,
} from "@/entities/page-block/lib/block-colors";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	addColumn,
	addRow,
	changeCells,
	colorCells,
	copyCells,
	createSimpleTable,
	getCellStyle,
	getColumnCount,
	getSharedColor,
	getWholeTable,
	isInRange,
	moveLine,
	readSimpleTable,
	removeLine,
	setColumnWidth,
	type SimpleTable,
	type TableAxis,
	type TableRange,
	toTableContent,
} from "@/entities/page-block/lib/simple-table";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import {
	getTableCellClassName,
	SimpleTableFrame,
} from "@/entities/page-block/ui/simple-table-frame";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { ColumnResizeHandle } from "@/widgets/database-view/ui/column-resize-handle";
import { BlockColorOptions } from "@/widgets/page-block-editor/ui/block-color-menu";
import { useTableReorder } from "../model/use-table-reorder";
import { useTableSelection } from "../model/use-table-selection";
import { SimpleTableCellMenu } from "./simple-table-cell-menu";

const GRIP_CLASS =
	"absolute z-10 flex cursor-grab touch-none items-center justify-center rounded-sm opacity-0 transition-opacity hover:bg-accent group-hover/table:opacity-60 hover:opacity-100! active:cursor-grabbing [@media(hover:none)]:hidden";
const SETTING_CLASS =
	"flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13.5px] hover:bg-accent";

interface SimpleTableBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

function getTable(block: PageBlockNode): SimpleTable {
	const table = readSimpleTable(block.content);
	return getColumnCount(table) > 0 ? table : createSimpleTable();
}

export function SimpleTableBlockEditor({
	block,
	shareToken,
}: SimpleTableBlockEditorProps) {
	const t = useTranslations("blocks");
	const [table, setTable] = useState(() => getTable(block));
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [selectionColorsOpen, setSelectionColorsOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const hasUnsavedTextRef = useRef(false);
	const updateBlock = useUpdatePageBlock(shareToken);
	const { range, setRange, startSweep } = useTableSelection(
		rootRef,
		(copied) => copyCells(table, copied),
	);

	useEffect(() => {
		if (!hasUnsavedTextRef.current) setTable(getTable(block));
	}, [block]);

	const saveTable = (nextTable: SimpleTable) => {
		hasUnsavedTextRef.current = false;
		setTable(nextTable);
		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: toTableContent(nextTable),
		});
	};

	const changeLines = (nextTable: SimpleTable) => {
		setRange(null);
		saveTable(nextTable);
	};

	const moveTo = (axis: TableAxis, from: number, to: number) =>
		changeLines(moveLine(table, axis, from, to));

	const { drag, startDrag } = useTableReorder(moveTo);

	const colorRange = (
		target: TableRange,
		key: BlockColorKey,
		color: BlockColor | null,
	) => saveTable(colorCells(table, target, key, color));

	const clearSelectedText = () => {
		if (!range) return;
		saveTable(changeCells(table, range, (cell) => ({ ...cell, text: "" })));
	};

	const changeText = (row: number, column: number, text: string) => {
		hasUnsavedTextRef.current = true;
		const position = { row, column };
		setTable((current) =>
			changeCells(current, { from: position, to: position }, (cell) => ({
				...cell,
				text,
			})),
		);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (!range || !event.currentTarget.contains(event.target as Node)) return;
		if (event.key === "Escape") setRange(null);
		else if (event.key === "Delete" || event.key === "Backspace") {
			clearSelectedText();
		} else return;
		event.preventDefault();
		event.stopPropagation();
	};

	const lastColumn = getColumnCount(table) - 1;
	const getColumnLabel = (column: number) =>
		(table.hasHeaderRow && table.rows[0].cells[column]?.text) ||
		t("table.columnNumber", { number: column + 1 });

	return (
		<div
			ref={rootRef}
			tabIndex={-1}
			onKeyDown={handleKeyDown}
			className='group/table w-full outline-none'
		>
			<div className='mb-1 flex items-center justify-end gap-1'>
				{range && (
					<>
						<span role='status' className='mr-1 text-xs text-muted-foreground'>
							{t("table.selected", {
								count: table.rows.reduce(
									(total, row, rowIndex) =>
										total +
										row.cells.filter((_, column) =>
											isInRange(range, rowIndex, column),
										).length,
									0,
								),
							})}
						</span>
						<Popover
							open={selectionColorsOpen}
							onOpenChange={setSelectionColorsOpen}
						>
							<PopoverTrigger asChild>
								<Button
									type='button'
									variant='ghost'
									size='icon'
									aria-label={t("table.colorSelection")}
									title={t("table.colorSelection")}
									className='size-7 text-muted-foreground hover:text-foreground'
								>
									<Palette className='size-4' />
								</Button>
							</PopoverTrigger>
							<PopoverContent align='end' className='w-56 p-0'>
								<BlockColorOptions
									getCurrent={(key) => getSharedColor(table, range, key)}
									onSelect={(key, color) => {
										setSelectionColorsOpen(false);
										colorRange(range, key, color);
									}}
								/>
							</PopoverContent>
						</Popover>
						<Button
							type='button'
							variant='ghost'
							size='icon'
							aria-label={t("table.clearText")}
							title={t("table.clearText")}
							onClick={clearSelectedText}
							className='size-7 text-muted-foreground hover:text-foreground'
						>
							<Eraser className='size-4' />
						</Button>
					</>
				)}
				<Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
					<PopoverTrigger asChild>
						<Button
							type='button'
							variant='ghost'
							size='icon'
							aria-label={t("table.settings")}
							className='size-7 text-muted-foreground hover:text-foreground'
						>
							<Settings2 className='size-4' />
						</Button>
					</PopoverTrigger>

					<PopoverContent side='bottom' align='end' className='w-48 p-1'>
						<button
							type='button'
							aria-pressed={table.hasHeaderRow}
							onClick={() =>
								saveTable({ ...table, hasHeaderRow: !table.hasHeaderRow })
							}
							className={SETTING_CLASS}
						>
							<span className='flex size-4 items-center justify-center'>
								{table.hasHeaderRow && <Check className='size-4' />}
							</span>
							<span>{t("headerRow")}</span>
						</button>

						<button
							type='button'
							aria-pressed={table.hasHeaderColumn}
							onClick={() =>
								saveTable({
									...table,
									hasHeaderColumn: !table.hasHeaderColumn,
								})
							}
							className={SETTING_CLASS}
						>
							<span className='flex size-4 items-center justify-center'>
								{table.hasHeaderColumn && <Check className='size-4' />}
							</span>
							<span>{t("headerColumn")}</span>
						</button>

						<button
							type='button'
							onClick={() => {
								setSettingsOpen(false);
								setRange(getWholeTable(table));
							}}
							className={SETTING_CLASS}
						>
							<SquareDashedMousePointer className='size-4' />
							<span>{t("table.selectAll")}</span>
						</button>
					</PopoverContent>
				</Popover>
			</div>

			<div className='flex items-start'>
				<SimpleTableFrame table={table}>
					{table.rows.map((row, rowIndex) => (
						<tr key={row.id} className='[&:last-child>td]:border-b-0'>
							{row.cells.map((cell, columnIndex) => {
								const line = { row: rowIndex, column: columnIndex };
								const isDropLine =
									drag !== null &&
									drag.to !== drag.from &&
									line[drag.axis] === drag.to;

								return (
									<td
										key={cell.id}
										data-row={rowIndex}
										data-column={columnIndex}
										style={getCellStyle(cell)}
										className={cn(
											getTableCellClassName(table, rowIndex, columnIndex),
											"group/cell relative p-0",
											drag && line[drag.axis] === drag.from && "opacity-50",
										)}
									>
										<input
											value={cell.text}
											onChange={(event) =>
												changeText(rowIndex, columnIndex, event.target.value)
											}
											onFocus={() => setRange(null)}
											onPointerDown={(event) => startSweep(event, line)}
											onBlur={() => {
												if (hasUnsavedTextRef.current) saveTable(table);
											}}
											className={cn(
												"w-full border-0 bg-transparent px-3 pr-9 outline-none focus:ring-2 focus:ring-ring focus:ring-inset",
												table.hasHeaderRow && rowIndex === 0
													? "h-[34px]"
													: "h-[38px]",
											)}
										/>

										{range && isInRange(range, rowIndex, columnIndex) && (
											<div
												aria-hidden='true'
												data-selected-cell=''
												className='pointer-events-none absolute inset-0 bg-ring/15 ring-1 ring-ring ring-inset'
											/>
										)}
										{isDropLine && (
											<div
												aria-hidden='true'
												className={cn(
													"pointer-events-none absolute z-10 bg-ring",
													drag.axis === "row"
														? "inset-x-0 h-0.5"
														: "inset-y-0 w-0.5",
													drag.to < drag.from
														? "top-0 left-0"
														: "right-0 bottom-0",
												)}
											/>
										)}

										{rowIndex === 0 && (
											<>
												<div
													aria-hidden='true'
													data-column-grip=''
													title={t("table.dragColumn")}
													onPointerDown={(event) =>
														startDrag(event, "column", columnIndex)
													}
													className={cn(
														GRIP_CLASS,
														"top-0 left-1/2 h-2.5 w-7 -translate-x-1/2",
													)}
												>
													<GripHorizontal className='size-3.5' />
												</div>
												<div
													className={cn(
														"absolute top-0 h-full w-0",
														columnIndex === lastColumn ? "right-[3px]" : "right-0",
													)}
												>
													<ColumnResizeHandle
														label={getColumnLabel(columnIndex)}
														onResize={(width) =>
															setTable(setColumnWidth(table, columnIndex, width))
														}
														onCommit={(width) =>
															saveTable(setColumnWidth(table, columnIndex, width))
														}
													/>
												</div>
											</>
										)}
										{columnIndex === 0 && (
											<div
												aria-hidden='true'
												data-row-grip=''
												title={t("table.dragRow")}
												onPointerDown={(event) =>
													startDrag(event, "row", rowIndex)
												}
												className={cn(
													GRIP_CLASS,
													"top-1/2 left-0 h-7 w-2.5 -translate-y-1/2",
												)}
											>
												<GripVertical className='size-3.5' />
											</div>
										)}

										<div className='absolute top-1 right-1 opacity-0 transition-opacity group-focus-within/cell:opacity-100 group-hover/cell:opacity-100 has-data-[state=open]:opacity-100'>
											<SimpleTableCellMenu
												table={table}
												position={line}
												onColor={colorRange}
												onMove={moveTo}
												onRemove={(axis, index) =>
													changeLines(removeLine(table, axis, index))
												}
											/>
										</div>
									</td>
								);
							})}
						</tr>
					))}
				</SimpleTableFrame>

				<button
					type='button'
					onClick={() => changeLines(addColumn(table))}
					title={t("addColumn")}
					className='ml-1 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground'
				>
					<Plus className='size-4' />
				</button>
			</div>

			<button
				type='button'
				onClick={() => changeLines(addRow(table))}
				className='mt-1 flex h-7 w-full items-center justify-center rounded-md px-2 text-xs text-faint hover:bg-accent hover:text-foreground'
			>
				<div className='flex items-center gap-1'>
					<Plus className='size-3.5' />
					<span>{t("addRow")}</span>
				</div>
			</button>
		</div>
	);
}
