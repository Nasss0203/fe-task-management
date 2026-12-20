"use client";

import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
	useDatabase,
	useDatabaseRows,
	useDatabaseView,
	useDatabaseViews,
	useSharedDatabase,
	useSharedDatabaseRows,
	useSharedDatabaseView,
	useSharedDatabaseViews,
} from "@/entities/database/model/database.queries";
import { useDatabaseRealtime } from "@/entities/database/model/database.realtime";
import { DatabaseViewType } from "@/entities/database/model/database.types";

import { filterRows } from "../lib/filter-rows";
import { sortRows } from "../lib/sort-rows";
import { DatabaseShareTokenContext } from "../model/share-token-context";
import { AddDatabaseViewPopover } from "./add-database-view-popover";
import { DatabaseCalendarFeedPopover } from "./database-calendar-feed-popover";
import { DatabaseTitle } from "./database-title";
import { DatabaseViewExportMenuItem } from "./database-view-export-menu-item";
import { DatabaseViewImportDialog } from "./database-view-import-dialog";
import { DatabaseViewFilterPopover } from "./database-view-filter-popover";
import { DatabaseViewGroupPopover } from "./database-view-group-popover";
import { DatabaseViewPropertiesPopover } from "./database-view-properties-popover";
import { DatabaseViewRenderer } from "./database-view-renderer";
import { MenuItem } from "./menu-item";
import { DatabaseViewSortPopover } from "./database-view-sort-popover";
import { DatabaseViewTab } from "./database-view-tab";

interface DatabaseViewBlockProps {
	databaseId: string;
	/** Defaults to the first view. */
	viewId?: string;
	/** View-only readers can switch views but change nothing. */
	readOnly?: boolean;
	/** Reads through a share link instead of workspace membership. */
	shareToken?: string;
	/** Called when the user picks or creates a view (the block saves it as its default). */
	onActiveViewChange?: (viewId: string) => void;
}

export function DatabaseViewBlock({
	databaseId,
	viewId,
	readOnly = false,
	shareToken,
	onActiveViewChange,
}: DatabaseViewBlockProps) {
	const t = useTranslations("db.view");
	const shared = Boolean(shareToken);

	const databaseQuery = useDatabase(databaseId, !shared);
	const sharedDatabaseQuery = useSharedDatabase(databaseId, shareToken, shared);
	const { data: database, isLoading: isDatabaseLoading } = shared
		? sharedDatabaseQuery
		: databaseQuery;

	useDatabaseRealtime(shared ? undefined : database);

	const viewsQuery = useDatabaseViews(databaseId, !shared);
	const sharedViewsQuery = useSharedDatabaseViews(databaseId, shareToken, shared);
	const { data: views = [], isLoading: isViewsLoading } = shared
		? sharedViewsQuery
		: viewsQuery;

	const rowsQuery = useDatabaseRows(databaseId, !shared);
	const sharedRowsQuery = useSharedDatabaseRows(databaseId, shareToken, shared);
	const { data: rows = [], isLoading: isRowsLoading } = shared
		? sharedRowsQuery
		: rowsQuery;

	const [activeViewId, setActiveViewId] = useState(viewId);
	const [isImportOpen, setIsImportOpen] = useState(false);

	useEffect(() => {
		setActiveViewId(viewId);
	}, [viewId]);

	const activeView =
		views.find((view) => view.id === activeViewId) ?? views[0];

	const selectView = (id: string) => {
		setActiveViewId(id);
		if (id !== activeView?.id) onActiveViewChange?.(id);
	};

	const viewDetailQuery = useDatabaseView(database?.id, activeView?.id, !shared);
	const sharedViewDetailQuery = useSharedDatabaseView(
		database?.id,
		activeView?.id,
		shareToken,
		shared,
	);
	const { data: activeViewDetail } = shared
		? sharedViewDetailQuery
		: viewDetailQuery;

	const visibleRows = useMemo(() => {
		const properties = database?.properties ?? [];
		return sortRows(
			filterRows(rows, properties, activeViewDetail?.filters),
			properties,
			activeViewDetail?.sorts,
		);
	}, [rows, database?.properties, activeViewDetail?.filters, activeViewDetail?.sorts]);

	if (isDatabaseLoading || isViewsLoading || isRowsLoading) {
		return (
			<div className='text-sm text-muted-foreground'>
				{t("loadingDatabase")}
			</div>
		);
	}

	if (!database) {
		return (
			<div className='text-sm text-destructive'>{t("notFound")}</div>
		);
	}

	if (!activeView) {
		return (
			<div className='text-sm text-muted-foreground'>
				{t("noViews")}
			</div>
		);
	}

	return (
		<DatabaseShareTokenContext.Provider value={shareToken}>
		<div className='w-full min-w-0 max-w-full'>
			{readOnly ? (
				<h3 className='mb-2 truncate px-1 py-0.5 text-2xl font-bold tracking-[-0.02em]'>
					{database.name || t("untitledDatabase")}
				</h3>
			) : (
				<DatabaseTitle databaseId={database.id} name={database.name} />
			)}
			<div className='mb-3 flex items-center justify-between gap-2 border-b border-border pb-2'>
				<div
					data-tour={readOnly ? undefined : "database-views"}
					className='flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:thin]'
				>
					{views.map((view) => (
						<DatabaseViewTab
							key={view.id}
							databaseId={database.id}
							view={view}
							active={view.id === activeView.id}
							onSelect={() => selectView(view.id)}
							onDuplicated={(copy) => selectView(copy.id)}
							readOnly={readOnly}
						/>
					))}

					{!readOnly && (
						<AddDatabaseViewPopover
							databaseId={database.id}
							views={views}
							onCreated={(view) => selectView(view.id)}
						/>
					)}
				</div>

				{!readOnly && (
				<div className='flex shrink-0 items-center gap-0.5'>
					{activeViewDetail && (
						<DatabaseViewFilterPopover
							databaseId={database.id}
							viewId={activeView.id}
							properties={database.properties}
							filters={activeViewDetail.filters ?? []}
						/>
					)}
					{activeViewDetail && (
						<DatabaseViewSortPopover
							databaseId={database.id}
							viewId={activeView.id}
							properties={database.properties}
							sorts={activeViewDetail.sorts ?? []}
						/>
					)}
					{activeViewDetail &&
						activeView.type !== DatabaseViewType.CALENDAR && (
							<DatabaseViewGroupPopover
								databaseId={database.id}
								viewId={activeView.id}
								viewType={activeView.type}
								properties={database.properties}
								groupBy={activeViewDetail.groupBy ?? null}
							/>
						)}
					{activeViewDetail && (
						<DatabaseViewPropertiesPopover
							databaseId={database.id}
							view={activeView}
							properties={database.properties}
							viewProperties={activeViewDetail.properties}
							actions={
								<>
									<DatabaseViewExportMenuItem
										database={database}
										view={activeView}
										viewDetail={activeViewDetail}
										rows={visibleRows}
									/>
									<MenuItem icon={Upload} onClick={() => setIsImportOpen(true)}>
										{t("importCsv")}
									</MenuItem>
								</>
							}
						/>
					)}
					{activeView.type === DatabaseViewType.CALENDAR && (
						<DatabaseCalendarFeedPopover
							databaseId={database.id}
							properties={database.properties}
						/>
					)}
					{/* sau này */}
					{/* Search */}
					{/* Settings */}
					{/* New */}
				</div>
				)}
			</div>

			<DatabaseViewRenderer
				database={database}
				view={activeView}
				viewDetail={activeViewDetail}
				rows={visibleRows}
				allRows={rows}
				readOnly={readOnly}
			/>

			{!readOnly && (
				<DatabaseViewImportDialog
					database={database}
					open={isImportOpen}
					onOpenChange={setIsImportOpen}
				/>
			)}
		</div>
		</DatabaseShareTokenContext.Provider>
	);
}
