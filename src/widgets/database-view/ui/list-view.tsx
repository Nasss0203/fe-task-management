"use client";

import { useTranslations } from "next-intl";
import { FileText, PanelRightOpen, Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "@/shared/lib/utils";

import type {
	Database,
	DatabaseRow,
	DatabaseViewDetail,
} from "@/entities/database/model/database.types";

import {
	getRowValueMap,
	getTitleProperty,
	getVisibleProperties,
} from "../lib/view-properties";
import { flattenRowTree, getSubtaskProgress } from "../lib/row-tree";
import { useIncrementalRows } from "../model/use-incremental-rows";
import { useQuickAddRow } from "../model/use-quick-add-row";
import type { OpenRowHandler } from "./database-view-renderer";
import { LoadMoreRows } from "./load-more-rows";
import { RowActionsMenu } from "./row-actions-menu";
import { RowPropertySummary } from "./row-property-summary";
import { RenameRowButton, RowTitle } from "./row-title";
import { SubtaskProgress, SubtaskToggle } from "./subtask-toggle";

interface ListViewProps {
	database: Database;
	viewDetail: DatabaseViewDetail;
	rows: DatabaseRow[];
	/** Every row of the database, to place sub-tasks and parents the filters left out. */
	allRows?: DatabaseRow[];
	onOpenRow: OpenRowHandler;
	readOnly?: boolean;
}

export function ListView({
	database,
	viewDetail,
	rows,
	allRows = rows,
	onOpenRow,
	readOnly = false,
}: ListViewProps) {
	const t = useTranslations("db.table");
	const titleProperty = getTitleProperty(database);
	const visibleProperties = getVisibleProperties(database, viewDetail);
	const { addRow, focusRowId, isPending } = useQuickAddRow(database);
	// Row whose name is being edited inline (pencil button or a just-added row).
	const [editingRowId, setEditingRowId] = useState<string | null>(null);
	const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set());
	const toggleCollapsed = (rowId: string) =>
		setCollapsedIds((current) => {
			const next = new Set(current);
			if (!next.delete(rowId)) next.add(rowId);
			return next;
		});
	const treeRows = flattenRowTree(rows, allRows, collapsedIds);
	const { visibleItems, hasMore, showMore } = useIncrementalRows(
		treeRows,
		viewDetail.id,
		treeRows.findIndex((item) => item.row.id === focusRowId),
	);

	return (
		<div className='w-full min-w-0'>
			<ul>
				{visibleItems.map((item) => {
					const { row } = item;
					const values = getRowValueMap(row);
					const toggle = (
						<SubtaskToggle
							item={item}
							collapsed={collapsedIds.has(row.id)}
							onToggle={() => toggleCollapsed(row.id)}
						/>
					);
					const editing = row.id === editingRowId;
					const summary = (
						<RowPropertySummary
							databaseId={database.id}
							pageId={database.pageId}
							rowId={row.id}
							properties={visibleProperties}
							values={values}
							layout='inline'
						/>
					);

					return (
						<li
							key={row.id}
							className={cn(
								"group/row flex min-h-[38px] items-center gap-2 border-b border-border px-1 text-[13.5px] transition-colors hover:bg-accent/50",
								item.dimmed && "opacity-50",
							)}
						>
							{editing ? (
								<div className='flex min-w-0 flex-1 items-center gap-2 px-1'>
									{toggle}
									<FileText className='size-4 shrink-0 text-muted-foreground' />
									<RowTitle
										database={database}
										row={row}
										titleProperty={titleProperty}
										editing
										onEditingChange={() => setEditingRowId(null)}
									/>
								</div>
							) : (
								// The whole row opens the side peek, like Notion's list. A div (not a
								// button) so the rename button can sit right after the name.
								<div
									role='button'
									tabIndex={0}
									onClick={() => onOpenRow(row.id)}
									onKeyDown={(event) => {
										if (event.key === "Enter" || event.key === " ") {
											event.preventDefault();
											onOpenRow(row.id);
										}
									}}
									className='flex min-w-0 flex-1 cursor-pointer items-center gap-2 self-stretch rounded-sm px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50'
								>
									{toggle}
									<FileText className='size-4 shrink-0 text-muted-foreground' />
									<RowTitle
										database={database}
										row={row}
										titleProperty={titleProperty}
										editing={false}
										onEditingChange={() => undefined}
										className='min-w-[60px] shrink'
									/>
									{titleProperty && !readOnly && (
										<RenameRowButton onClick={() => setEditingRowId(row.id)} />
									)}
									<SubtaskProgress
										progress={getSubtaskProgress(database, allRows, row.id)}
									/>
									<span className='ml-auto hidden min-w-0 max-w-[65%] sm:block'>
										{summary}
									</span>
									<PanelRightOpen className='size-4 shrink-0 text-muted-foreground opacity-0 group-hover/row:opacity-100 [@media(hover:none)]:hidden' />
								</div>
							)}

							{!readOnly && (
								<div className='w-8 shrink-0'>
									<RowActionsMenu
										databaseId={database.id}
										rowId={row.id}
										onOpenRow={onOpenRow}
									/>
								</div>
							)}
						</li>
					);
				})}

				{rows.length === 0 && (
					<li className='border-b border-border px-2 py-5 text-[13.5px] text-faint'>
						{t("noRowsYet")}
					</li>
				)}
			</ul>

			{hasMore && <LoadMoreRows onLoadMore={showMore} />}

			{!readOnly && (
				<button
					type='button'
					disabled={isPending}
					onClick={async () => {
						const rowId = await addRow();
						if (rowId) setEditingRowId(rowId);
					}}
					className='flex h-9 w-full items-center gap-1.5 rounded-md px-2 text-[13.5px] text-faint transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50'
				>
					<Plus className='size-3.5' />
					{isPending ? t("adding") : t("newRow")}
				</button>
			)}
		</div>
	);
}
