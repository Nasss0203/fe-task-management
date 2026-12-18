"use client";

import { useTranslations } from "next-intl";
import {
	DndContext,
	DragOverlay,
	KeyboardSensor,
	MouseSensor,
	TouchSensor,
	closestCorners,
	pointerWithin,
	useDroppable,
	useSensor,
	useSensors,
	type CollisionDetection,
	type DragEndEvent,
	type DragOverEvent,
	type DragStartEvent,
} from "@dnd-kit/core";
import {
	SortableContext,
	useSortable,
	type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { KanbanSquare, MoreHorizontal, Plus } from "lucide-react";
import {
	Fragment,
	useRef,
	useState,
	type CSSProperties,
	type ReactNode,
} from "react";
import { toast } from "sonner";

import {
	useAddDatabaseProperty,
	useAddPropertyOption,
	useMoveDatabaseRow,
	useSetDatabaseRowValue,
} from "@/entities/database/model/database.mutations";
import {
	PropertyType,
	type Database,
	type DatabaseProperty,
	type DatabaseRow,
	type DatabaseViewDetail,
	type PropertyOption,
} from "@/entities/database/model/database.types";
import { PropertyIcon } from "@/entities/database/ui/database-visuals";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import {
	getRowValueMap,
	getTitleProperty,
	getUniqueName,
	getVisibleProperties,
	isEmptyValue,
} from "../lib/view-properties";
import { useQuickAddRow } from "../model/use-quick-add-row";
import { DatabaseViewEmptyGuide } from "./database-view-empty-guide";
import type { OpenRowHandler } from "./database-view-renderer";
import { PropertyOptionMenu } from "./property-option-menu";
import { RowActionsMenu } from "./row-actions-menu";
import { RowPropertySummary } from "./row-property-summary";
import { RenameRowButton, RowTitle } from "./row-title";

const NO_GROUP_ID = "__no_group__";
const DROP_AT_END = "__drop_at_end__";

const noShiftStrategy: SortingStrategy = () => null;

function DropLine() {
	return (
		<div
			aria-hidden
			className='-my-[5px] h-0.5 rounded-full bg-(--board-text)'
		/>
	);
}

// Cards stay compact: only people, dates and option badges; the full row is in the side peek.
const CARD_PROPERTY_TYPES = new Set<PropertyType>([
	PropertyType.PERSON,
	PropertyType.DATE,
	PropertyType.STATUS,
	PropertyType.SELECT,
	PropertyType.MULTI_SELECT,
]);

// Prefer the card under the pointer, then its column; keyboard drags have no
// pointer, so fall back to the nearest target.
const collisionDetection: CollisionDetection = (args) => {
	const hits = pointerWithin(args);
	const cardHits = hits.filter(
		(hit) => hit.data?.droppableContainer?.data.current?.type === "card",
	);
	if (cardHits.length) return cardHits;
	return hits.length ? hits : closestCorners(args);
};

interface BoardViewProps {
	database: Database;
	viewDetail: DatabaseViewDetail;
	rows: DatabaseRow[];
	onOpenRow: OpenRowHandler;
	readOnly?: boolean;
}

/** Status first (Notion's default board grouping), then Select. */
function getGroupCandidates(database: Database) {
	return [
		...database.properties.filter((p) => p.type === PropertyType.STATUS),
		...database.properties.filter((p) => p.type === PropertyType.SELECT),
	];
}

export function BoardView({
	database,
	viewDetail,
	rows,
	onOpenRow,
	readOnly = false,
}: BoardViewProps) {
	const t = useTranslations("db.board");
	const candidates = getGroupCandidates(database);
	const groupProperty =
		candidates.find((property) => property.id === viewDetail.groupBy) ??
		candidates[0];

	if (!groupProperty) {
		return readOnly ? (
			<DatabaseViewEmptyGuide
				icon={KanbanSquare}
				title={t("needsProperty")}
				description={t("askEditor")}
			/>
		) : (
			<BoardSetupGuide database={database} />
		);
	}

	return (
		<BoardColumns
			key={groupProperty.id}
			database={database}
			viewDetail={viewDetail}
			rows={rows}
			onOpenRow={onOpenRow}
			groupProperty={groupProperty}
			readOnly={readOnly}
		/>
	);
}

function BoardSetupGuide({ database }: { database: Database }) {
	const t = useTranslations("db.board");
	const addPropertyMutation = useAddDatabaseProperty(database.id);
	const names = database.properties.map((property) => property.name);

	const add = (type: PropertyType, base: string) =>
		addPropertyMutation.mutate(
			{ name: getUniqueName(base, names), type },
			{ onError: () => toast.error(t("addPropertyFailed")) },
		);

	return (
		<DatabaseViewEmptyGuide
			icon={KanbanSquare}
			title={t("needsProperty")}
			description={t("setupDescription")}
		>
			<button
				type='button'
				disabled={addPropertyMutation.isPending}
				onClick={() => add(PropertyType.STATUS, "Status")}
				className='inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50'
			>
				<PropertyIcon type={PropertyType.STATUS} />
				{t("addStatus")}
			</button>
			<button
				type='button'
				disabled={addPropertyMutation.isPending}
				onClick={() => add(PropertyType.SELECT, "Select")}
				className='inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm hover:bg-muted disabled:opacity-50'
			>
				<PropertyIcon type={PropertyType.SELECT} />
				{t("addSelect")}
			</button>
		</DatabaseViewEmptyGuide>
	);
}

interface BoardColumnsProps extends BoardViewProps {
	groupProperty: DatabaseProperty;
}

function BoardColumns({
	database,
	viewDetail,
	rows,
	onOpenRow,
	groupProperty,
	readOnly = false,
}: BoardColumnsProps) {
	const t = useTranslations("db.board");
	const tGroups = useTranslations("db.groups");
	const titleProperty = getTitleProperty(database);
	const cardProperties = getVisibleProperties(database, viewDetail).filter(
		(property) =>
			property.id !== groupProperty.id &&
			CARD_PROPERTY_TYPES.has(property.type),
	);
	const setValueMutation = useSetDatabaseRowValue(database.id);
	const moveRowMutation = useMoveDatabaseRow(database.id);
	const manualOrder = (viewDetail.sorts?.length ?? 0) === 0;
	const { addRow, isPending } = useQuickAddRow(database);
	const [activeRowId, setActiveRowId] = useState<string | null>(null);
	const [overId, setOverId] = useState<string | null>(null);
	// Card whose name is being edited inline (pencil button or a just-added card).
	const [editingRowId, setEditingRowId] = useState<string | null>(null);

	const sensors = useSensors(
		// Small distance so clicks still focus the title input inside a card;
		// touch needs a long-press so swiping still scrolls the board.
		useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
		useSensor(TouchSensor, {
			activationConstraint: { delay: 250, tolerance: 5 },
		}),
		// Space picks a card up; Enter is left free to open it.
		useSensor(KeyboardSensor, {
			keyboardCodes: {
				start: ["Space"],
				cancel: ["Escape"],
				end: ["Space", "Enter"],
			},
		}),
	);

	const options = [...groupProperty.options].sort(
		(a, b) => Number(a.position) - Number(b.position),
	);
	const optionIds = new Set(options.map((option) => option.id));

	const groupOf = (row: DatabaseRow) => {
		const value = getRowValueMap(row).get(groupProperty.id);
		return typeof value === "string" && optionIds.has(value)
			? value
			: NO_GROUP_ID;
	};

	const columns = [
		{ id: NO_GROUP_ID, name: tGroups("none", { name: groupProperty.name }), color: null },
		...options,
	]
		.map((column) => ({
			...column,
			rows: rows.filter((row) => groupOf(row) === column.id),
		}))
		// Status always has a value for new rows, so "No Status" only shows
		// while older rows still lack one.
		.filter(
			(column) =>
				column.id !== NO_GROUP_ID ||
				groupProperty.type !== PropertyType.STATUS ||
				column.rows.length > 0,
		);

	const activeRow = rows.find((row) => row.id === activeRowId);

	const resolveDrop = (rowId: string, overId: string | null) => {
		const row = rows.find((item) => item.id === rowId);
		if (!row || !overId) return null;

		const overRow = rows.find((item) => item.id === overId);
		const targetColumn = overRow ? groupOf(overRow) : overId;
		if (!overRow && !columns.some((column) => column.id === overId))
			return null;

		const sourceColumn = groupOf(row);
		const sameColumn = sourceColumn === targetColumn;
		const sourceRows = rows.filter((item) => groupOf(item) === sourceColumn);
		const targetRows = rows.filter(
			(item) => item.id !== row.id && groupOf(item) === targetColumn,
		);

		let insertAt: number | null = targetRows.length;
		if (overRow && overRow.id !== row.id) {
			const overIndex = targetRows.findIndex((item) => item.id === overRow.id);
			const movingDown =
				sameColumn &&
				sourceRows.indexOf(row) <
					sourceRows.findIndex((item) => item.id === overRow.id);
			insertAt = movingDown ? overIndex + 1 : overIndex;
		} else if (sameColumn) {
			insertAt = null;
		}

		return { row, targetColumn, sameColumn, sourceRows, targetRows, insertAt };
	};

	const dropTarget = activeRowId ? resolveDrop(activeRowId, overId) : null;

	const handleDragStart = (event: DragStartEvent) =>
		setActiveRowId(String(event.active.id));

	const handleDragOver = ({ over }: DragOverEvent) =>
		setOverId(over ? String(over.id) : null);

	const handleDragCancel = () => {
		setActiveRowId(null);
		setOverId(null);
	};

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		handleDragCancel();
		const drop = resolveDrop(String(active.id), over ? String(over.id) : null);
		if (!drop || drop.insertAt === null) return;
		const { row, targetColumn, sameColumn, sourceRows, targetRows, insertAt } =
			drop;

		const previousRowId = targetRows[insertAt - 1]?.id ?? null;
		const nextRowId = targetRows[insertAt]?.id ?? null;

		if (!sameColumn) {
			setValueMutation.mutate(
				{
					rowId: row.id,
					propertyId: groupProperty.id,
					value: targetColumn === NO_GROUP_ID ? null : targetColumn,
				},
				{ onError: () => toast.error(t("moveFailed")) },
			);
		}

		const index = sourceRows.indexOf(row);
		const unchanged =
			sameColumn &&
			(sourceRows[index - 1]?.id ?? null) === previousRowId &&
			(sourceRows[index + 1]?.id ?? null) === nextRowId;

		if (manualOrder && !unchanged) {
			moveRowMutation.mutate(
				{ rowId: row.id, previousRowId, nextRowId },
				{ onError: () => toast.error(t("orderFailed")) },
			);
		}
	};

	return (
		<div className='w-full min-w-0'>
			<div className='mb-3 flex items-center gap-2 text-xs text-muted-foreground'>
				<PropertyIcon type={groupProperty.type} className='size-3.5' />
				<span>
					{t("groupedBy")}{" "}
					<span className='font-medium text-foreground'>
						{groupProperty.name}
					</span>
				</span>
			</div>

			<DndContext
				sensors={sensors}
				collisionDetection={collisionDetection}
				onDragStart={handleDragStart}
				onDragOver={handleDragOver}
				onDragEnd={handleDragEnd}
				onDragCancel={handleDragCancel}
			>
				<div className='flex items-start gap-4 overflow-x-auto pb-3'>
					{columns.map((column) => {
						const isDropTarget = dropTarget?.targetColumn === column.id;
						const dropBeforeId =
							isDropTarget && dropTarget.insertAt !== null
								? (dropTarget.targetRows[dropTarget.insertAt]?.id ??
									DROP_AT_END)
								: null;
						return (
							<BoardColumn
								key={column.id}
								id={column.id}
								name={column.name}
								color={column.color}
								isDropTarget={isDropTarget}
								databaseId={database.id}
								property={groupProperty}
								option={groupProperty.options.find(
									(item) => item.id === column.id,
								)}
								count={column.rows.length}
								isPending={isPending}
								readOnly={readOnly}
								onAdd={async () => {
									const rowId = await addRow([
										{
											propertyId: groupProperty.id,
											value: column.id === NO_GROUP_ID ? undefined : column.id,
										},
									]);
									if (rowId) setEditingRowId(rowId);
								}}
							>
								<SortableContext
									items={column.rows.map((row) => row.id)}
									strategy={noShiftStrategy}
								>
									{column.rows.map((row) => (
										<Fragment key={row.id}>
											{dropBeforeId === row.id && <DropLine />}
											<BoardCard
												row={row}
												database={database}
												titleProperty={titleProperty}
												cardProperties={cardProperties}
												onOpen={() => onOpenRow(row.id)}
												editing={row.id === editingRowId}
												onEditingChange={(editing) =>
													setEditingRowId(editing ? row.id : null)
												}
												readOnly={readOnly}
											/>
										</Fragment>
									))}
									{dropBeforeId === DROP_AT_END && <DropLine />}
								</SortableContext>
							</BoardColumn>
						);
					})}

					{!readOnly && (
						<NewGroupColumn databaseId={database.id} property={groupProperty} />
					)}
				</div>

				<DragOverlay dropAnimation={null}>
					{activeRow && (
						<div className='w-[272px] rotate-1 cursor-grabbing rounded-lg border border-border bg-card px-3 py-2.5 text-[13.5px] font-medium shadow-elevated'>
							{(titleProperty &&
								(getRowValueMap(activeRow).get(titleProperty.id) as string)) ||
								t("untitled")}
						</div>
					)}
				</DragOverlay>
			</DndContext>
		</div>
	);
}

interface BoardColumnProps {
	id: string;
	name: string;
	color: string | null;
	isDropTarget: boolean;
	databaseId: string;
	property: DatabaseProperty;
	/** Missing for the "No …" column, which has no option to edit. */
	option?: PropertyOption;
	count: number;
	isPending: boolean;
	readOnly: boolean;
	onAdd: () => void;
	children: ReactNode;
}

function getTintStyle(color: string | null) {
	const tint = color ?? "var(--muted-foreground)";
	const mix = (percent: number, base = "transparent") =>
		`color-mix(in srgb, ${tint} ${percent}%, ${base})`;
	return {
		"--board-column": mix(7),
		"--board-column-over": mix(14),
		"--board-card": mix(9),
		"--board-card-hover": mix(15),
		"--board-label": mix(20),
		"--board-text": mix(70, "var(--foreground)"),
	} as CSSProperties;
}

function ColumnLabel({ name, noGroup }: { name: string; noGroup: boolean }) {
	return (
		<span
			className={cn(
				"block truncate text-[13.5px] font-medium",
				noGroup
					? "text-foreground"
					: "rounded-[4px] bg-(--board-label) px-1.5 leading-[22px] text-(--board-text)",
			)}
		>
			{name}
		</span>
	);
}

function BoardColumn({
	id,
	name,
	color,
	isDropTarget,
	databaseId,
	property,
	option,
	count,
	isPending,
	readOnly,
	onAdd,
	children,
}: BoardColumnProps) {
	const t = useTranslations("db.board");
	const { setNodeRef } = useDroppable({ id });
	const noGroup = id === NO_GROUP_ID;
	const [menuOpen, setMenuOpen] = useState(false);

	return (
		<section
			ref={setNodeRef}
			aria-label={t("column", { name })}
			style={getTintStyle(color)}
			className={cn(
				"group/column flex w-[272px] shrink-0 flex-col gap-2 rounded-xl bg-(--board-column) p-2 transition-colors",
				isDropTarget && "bg-(--board-column-over) ring-2 ring-(--board-label)",
			)}
		>
			<header className='flex h-7 items-center gap-2 px-1'>
				{readOnly || noGroup || !option ? (
					<ColumnLabel name={name} noGroup={noGroup || !option} />
				) : (
					<Popover open={menuOpen} onOpenChange={setMenuOpen}>
						<PopoverTrigger asChild>
							<button
								type='button'
								aria-label={t("editColumn", { name })}
								className='min-w-0 rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50'
							>
								<ColumnLabel name={name} noGroup={false} />
							</button>
						</PopoverTrigger>
						<PopoverContent align='start' className='w-48 p-1.5'>
							<PropertyOptionMenu
								databaseId={databaseId}
								property={property}
								option={option}
								onDone={() => setMenuOpen(false)}
							/>
						</PopoverContent>
					</Popover>
				)}
				<span className='text-[13px] tabular-nums text-(--board-text) opacity-70'>
					{count}
				</span>
				{option && !readOnly && (
					<button
						type='button'
						aria-label={t("columnOptions", { name })}
						onClick={() => setMenuOpen(true)}
						className='flex size-6 items-center justify-center rounded-sm text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/column:opacity-100 [@media(hover:none)]:opacity-100'
					>
						<MoreHorizontal className='size-3.5' />
					</button>
				)}
				{!readOnly && (
					<button
						type='button'
						aria-label={t("addTo", { name })}
						disabled={isPending}
						onClick={onAdd}
						className='ml-auto flex size-6 items-center justify-center rounded-sm text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/column:opacity-100 disabled:opacity-50 [@media(hover:none)]:opacity-100'
					>
						<Plus className='size-3.5' />
					</button>
				)}
			</header>

			{children}

			{!readOnly && (
				<button
					type='button'
					disabled={isPending}
					onClick={onAdd}
					className='flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] text-(--board-text) opacity-80 transition-colors hover:bg-(--board-card) hover:opacity-100 disabled:opacity-50'
				>
					<Plus className='size-3.5' />
					{t("new")}
				</button>
			)}
		</section>
	);
}

interface BoardCardProps {
	row: DatabaseRow;
	database: Database;
	titleProperty?: DatabaseProperty;
	cardProperties: DatabaseProperty[];
	onOpen: () => void;
	editing: boolean;
	onEditingChange: (editing: boolean) => void;
	readOnly: boolean;
}

function BoardCard({
	row,
	database,
	titleProperty,
	cardProperties,
	onOpen,
	editing,
	onEditingChange,
	readOnly,
}: BoardCardProps) {
	const t = useTranslations("db.board");
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({
		id: row.id,
		disabled: editing || readOnly,
		data: { type: "card" },
	});
	const values = getRowValueMap(row);
	const title = titleProperty && (values.get(titleProperty.id) as string);
	const personProperties = cardProperties.filter(
		(property) =>
			property.type === PropertyType.PERSON &&
			!isEmptyValue(values.get(property.id)),
	);
	const metaProperties = cardProperties.filter(
		(property) => property.type !== PropertyType.PERSON,
	);
	const summaryProps = {
		databaseId: database.id,
		pageId: database.pageId,
		rowId: row.id,
		values,
		layout: "card" as const,
	};

	return (
		<article
			ref={setNodeRef}
			style={{ transform: CSS.Translate.toString(transform), transition }}
			{...attributes}
			{...listeners}
			aria-roledescription={readOnly ? undefined : t("draggable")}
			aria-label={title || t("untitled")}
			// A click without dragging (the sensors need 6px / a long-press) opens it.
			onClick={onOpen}
			onKeyDown={(event) => {
				listeners?.onKeyDown?.(event);
				if (event.key === "Enter" && !isDragging) onOpen();
			}}
			className={cn(
				"group/row relative flex flex-col gap-2 rounded-lg bg-(--board-card) px-3 py-2.5 text-[13.5px] outline-none transition-colors hover:bg-(--board-card-hover) focus-visible:ring-2 focus-visible:ring-ring/50",
				readOnly ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
				isDragging && "opacity-40",
			)}
		>
			<div
				className={cn(
					"flex min-w-0 items-start gap-2",
					!readOnly && personProperties.length === 0 && "pr-14",
				)}
			>
				<RowTitle
					database={database}
					row={row}
					titleProperty={titleProperty}
					editing={editing}
					onEditingChange={onEditingChange}
					className='text-[13.5px]'
				/>
				{personProperties.length > 0 && (
					<div className='ml-auto shrink-0 [&_[data-slot=avatar]+span]:sr-only [&_[data-slot=avatar]]:size-[18px]'>
						<RowPropertySummary
							{...summaryProps}
							properties={personProperties}
						/>
					</div>
				)}
			</div>

			<div>
				<RowPropertySummary {...summaryProps} properties={metaProperties} />
			</div>

			{/* Opening the menu must not start a drag (Mouse/Touch sensors). */}
			{!readOnly && (
				<div
					className='absolute right-1 top-1 flex items-center gap-0.5 rounded-md group-hover/row:bg-(--board-card-hover) [&_button]:size-6'
					onMouseDown={(event) => event.stopPropagation()}
					onTouchStart={(event) => event.stopPropagation()}
					onClick={(event) => event.stopPropagation()}
					onKeyDown={(event) => event.stopPropagation()}
				>
					{titleProperty && !editing && (
						<RenameRowButton onClick={() => onEditingChange(true)} />
					)}
					<RowActionsMenu databaseId={database.id} rowId={row.id} />
				</div>
			)}
		</article>
	);
}

function NewGroupColumn({
	databaseId,
	property,
}: {
	databaseId: string;
	property: DatabaseProperty;
}) {
	const t = useTranslations("db.board");
	const [adding, setAdding] = useState(false);
	const [name, setName] = useState("");
	const addOptionMutation = useAddPropertyOption(databaseId, property.id);
	const savingRef = useRef(false);

	const save = () => {
		if (savingRef.current) return;
		const trimmed = name.trim();
		if (!trimmed) {
			setAdding(false);
			return;
		}
		if (
			property.options.some(
				(option) => option.name.toLowerCase() === trimmed.toLowerCase(),
			)
		) {
			toast.error(t("exists", { name: trimmed }));
			return;
		}
		savingRef.current = true;
		addOptionMutation.mutate(
			{ name: trimmed },
			{
				onSuccess: () => {
					setName("");
					setAdding(false);
				},
				onError: () => toast.error(t("addGroupFailed")),
				onSettled: () => {
					savingRef.current = false;
				},
			},
		);
	};

	if (!adding) {
		return (
			<button
				type='button'
				onClick={() => setAdding(true)}
				className='flex h-8 w-48 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground'
			>
				<Plus className='size-4' />
				{t("newGroup")}
			</button>
		);
	}

	return (
		<div className='w-56 shrink-0 rounded-lg border border-border p-2'>
			<input
				value={name}
				onChange={(event) => setName(event.target.value)}
				onBlur={save}
				onKeyDown={(event) => {
					if (event.key === "Enter") save();
					if (event.key === "Escape") {
						setName("");
						setAdding(false);
					}
				}}
				disabled={addOptionMutation.isPending}
				placeholder={t("newOption", { name: property.name })}
				aria-label={t("newOption", { name: property.name })}
				autoFocus
				className='h-8 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
			/>
		</div>
	);
}
