import type {
	Database,
	DatabaseProperty,
	DatabaseRow,
	DatabaseViewDetail,
	DatabaseViewProperty,
	DatabaseViewType,
	PropertyType,
} from "@/entities/database/model/database.types";
import {
	type PageBlock,
	PageBlockType,
} from "@/entities/page-block/model/page-block.types";

import { SANDBOX_USER_ID, type SandboxState } from "./snapshot-to-sandbox";

export interface SandboxRequest {
	method: string;
	path: string;
	body?: unknown;
}

export interface SandboxResponse {
	status: number;
	data: unknown;
	state: SandboxState;
}

type Body = Record<string, unknown>;

interface Context {
	state: SandboxState;
	body: Body;
	newId: () => string;
	now: string;
}

type Handler = (context: Context, params: string[]) => SandboxResponse;

class SandboxNotFound extends Error {}

function ok(state: SandboxState, data: unknown, status = 200): SandboxResponse {
	return { status, data, state };
}

function notFound(): never {
	throw new SandboxNotFound();
}

function knownIds(state: SandboxState): Set<string> {
	const ids = new Set<string>([state.page.id, state.page.workspace_id]);
	for (const block of state.blocks) ids.add(block.id);
	for (const database of state.databases) {
		ids.add(database.id);
		for (const property of database.properties) {
			ids.add(property.id);
			for (const option of property.options) ids.add(option.id);
		}
	}
	for (const view of state.views) ids.add(view.id);
	for (const row of state.rows) ids.add(row.id);
	return ids;
}

export function isSandboxPath(state: SandboxState, path: string): boolean {
	const ids = knownIds(state);
	return path.split("/").some((segment) => ids.has(decodeURIComponent(segment)));
}

function siblingsOf(
	blocks: PageBlock[],
	parentId: string | null,
	rowId: string | null,
): PageBlock[] {
	return blocks
		.filter(
			(block) =>
				block.parent_block_id === parentId && (block.row_id ?? null) === rowId,
		)
		.sort((left, right) => left.order_index - right.order_index);
}

function renumber(blocks: PageBlock[], ordered: PageBlock[]): PageBlock[] {
	const order = new Map(ordered.map((block, index) => [block.id, index]));
	return blocks.map((block) =>
		order.has(block.id) ? { ...block, order_index: order.get(block.id)! } : block,
	);
}

function findBlock(state: SandboxState, id: string): PageBlock {
	return state.blocks.find((block) => block.id === id) ?? notFound();
}

function subtreeIds(blocks: PageBlock[], rootId: string): Set<string> {
	const ids = new Set([rootId]);
	let grew = true;
	while (grew) {
		grew = false;
		for (const block of blocks) {
			if (block.parent_block_id && ids.has(block.parent_block_id) && !ids.has(block.id)) {
				ids.add(block.id);
				grew = true;
			}
		}
	}
	return ids;
}

function tidyColumns(blocks: PageBlock[], parentId: string | null): PageBlock[] {
	if (!parentId) return blocks;
	const parent = blocks.find((block) => block.id === parentId);
	if (!parent) return blocks;

	if (parent.type === PageBlockType.COLUMN) {
		if (blocks.some((block) => block.parent_block_id === parent.id)) return blocks;
		return tidyColumns(
			blocks.filter((block) => block.id !== parent.id),
			parent.parent_block_id,
		);
	}

	if (parent.type !== PageBlockType.COLUMN_LIST) return blocks;
	const columns = siblingsOf(blocks, parent.id, parent.row_id ?? null);
	if (columns.length >= 2) return blocks;

	const lastColumn = columns[0];
	const moved = lastColumn
		? siblingsOf(blocks, lastColumn.id, parent.row_id ?? null)
		: [];
	const movedIds = new Set(moved.map((block) => block.id));
	const outerSiblings = siblingsOf(blocks, parent.parent_block_id, parent.row_id ?? null);
	const index = outerSiblings.findIndex((block) => block.id === parent.id);

	let next = blocks
		.filter((block) => block.id !== parent.id && block.id !== lastColumn?.id)
		.map((block) =>
			movedIds.has(block.id)
				? { ...block, parent_block_id: parent.parent_block_id }
				: block,
		);
	const ordered = [
		...outerSiblings.slice(0, index),
		...moved,
		...outerSiblings.slice(index + 1),
	].map((block) => next.find((item) => item.id === block.id)!);
	next = renumber(next, ordered);
	return next;
}

function newBlock(
	context: Context,
	input: Partial<PageBlock> & { type: PageBlockType },
): PageBlock {
	return {
		id: context.newId(),
		page_id: context.state.page.id,
		parent_block_id: null,
		row_id: null,
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: 0,
		content: {},
		style_config: {},
		data_config: {},
		created_by: SANDBOX_USER_ID,
		is_open: true,
		created_at: context.now,
		updated_at: context.now,
		deleted_at: null,
		deleted_by: null,
		...input,
	};
}

function touch(state: SandboxState, now: string): SandboxState {
	return { ...state, page: { ...state.page, updatedAt: now } };
}

const createBlock: Handler = (context) => {
	const { state, body } = context;
	const parentId = (body.parent_block_id as string | null | undefined) ?? null;
	const rowId = (body.row_id as string | null | undefined) ?? null;
	const afterId = (body.after_block_id as string | null | undefined) ?? null;
	const siblings = siblingsOf(state.blocks, parentId, rowId);

	let blocks = state.blocks;
	let orderIndex = siblings.length > 0 ? siblings[siblings.length - 1].order_index + 1 : 0;
	if (afterId) {
		const after = findBlock(state, afterId);
		orderIndex = after.order_index + 1;
		const shifted = new Set(
			siblings.filter((block) => block.order_index >= orderIndex).map((block) => block.id),
		);
		blocks = blocks.map((block) =>
			shifted.has(block.id) ? { ...block, order_index: block.order_index + 1 } : block,
		);
	}

	const created = newBlock(context, {
		type: body.type as PageBlockType,
		parent_block_id: parentId,
		row_id: rowId,
		order_index: orderIndex,
		content: (body.content as PageBlock["content"]) ?? {},
		style_config: (body.style_config as PageBlock["style_config"]) ?? {},
		data_config: (body.data_config as PageBlock["data_config"]) ?? {},
	});

	return ok(touch({ ...state, blocks: [...blocks, created] }, context.now), created, 201);
};

const updateBlock: Handler = (context, [id]) => {
	const block = findBlock(context.state, id);
	const allowed = ["type", "title", "content", "style_config", "data_config", "is_open"];
	const patch = Object.fromEntries(
		Object.entries(context.body).filter(([key]) => allowed.includes(key)),
	);
	const updated = { ...block, ...patch, updated_at: context.now } as PageBlock;
	const blocks = context.state.blocks.map((item) => (item.id === id ? updated : item));
	return ok(touch({ ...context.state, blocks }, context.now), updated);
};

const moveBlock: Handler = (context, [id]) => {
	const source = findBlock(context.state, id);
	const targetParent = (context.body.target_parent_block_id as string | null) ?? null;
	const targetIndex = Math.max(0, Number(context.body.target_order_index) || 0);
	if (targetParent && subtreeIds(context.state.blocks, id).has(targetParent)) {
		throw new SandboxNotFound();
	}

	const rowId = source.row_id ?? null;
	let blocks = context.state.blocks.map((block) =>
		block.id === id ? { ...block, parent_block_id: targetParent } : block,
	);
	const moved = blocks.find((block) => block.id === id)!;
	const targetSiblings = siblingsOf(blocks, targetParent, rowId).filter(
		(block) => block.id !== id,
	);
	targetSiblings.splice(Math.min(targetIndex, targetSiblings.length), 0, moved);
	blocks = renumber(blocks, targetSiblings);

	if (source.parent_block_id !== targetParent) {
		blocks = renumber(blocks, siblingsOf(blocks, source.parent_block_id, rowId));
		blocks = tidyColumns(blocks, source.parent_block_id);
	}

	const result = blocks.find((block) => block.id === id)!;
	return ok(touch({ ...context.state, blocks }, context.now), result);
};

const deleteBlock: Handler = (context, [id]) => {
	const block = findBlock(context.state, id);
	const removed = subtreeIds(context.state.blocks, id);
	let blocks = context.state.blocks.filter((item) => !removed.has(item.id));
	blocks = tidyColumns(blocks, block.parent_block_id);
	return ok(touch({ ...context.state, blocks }, context.now), null);
};

const duplicateBlock: Handler = (context, [id]) => {
	const source = findBlock(context.state, id);
	const ids = subtreeIds(context.state.blocks, id);
	const idMap = new Map([...ids].map((oldId) => [oldId, context.newId()]));
	const copies = context.state.blocks
		.filter((block) => ids.has(block.id))
		.map((block) => ({
			...block,
			id: idMap.get(block.id)!,
			parent_block_id:
				block.id === id
					? block.parent_block_id
					: idMap.get(block.parent_block_id!) ?? block.parent_block_id,
			order_index: block.id === id ? source.order_index + 1 : block.order_index,
			created_at: context.now,
			updated_at: context.now,
		}));
	const shifted = new Set(
		siblingsOf(context.state.blocks, source.parent_block_id, source.row_id ?? null)
			.filter((block) => block.order_index > source.order_index)
			.map((block) => block.id),
	);
	const blocks = [
		...context.state.blocks.map((block) =>
			shifted.has(block.id) ? { ...block, order_index: block.order_index + 1 } : block,
		),
		...copies,
	];
	const root = copies.find((block) => block.id === idMap.get(id))!;
	return ok(touch({ ...context.state, blocks }, context.now), root, 201);
};

const createColumns: Handler = (context) => {
	const blockIds = (context.body.block_ids as string[]) ?? [];
	const selected = blockIds.map((id) => findBlock(context.state, id));
	if (selected.length < 2) notFound();
	const [anchor] = selected;
	const rowId = anchor.row_id ?? null;
	const parentId = anchor.parent_block_id;
	const selectedIds = new Set(blockIds);
	const oldParents = new Set(selected.map((block) => block.parent_block_id));

	const list = newBlock(context, {
		type: PageBlockType.COLUMN_LIST,
		parent_block_id: parentId,
		row_id: rowId,
	});
	const widthRatio = Math.round((1 / selected.length) * 10000) / 10000;
	const columns = selected.map((_, index) =>
		newBlock(context, {
			type: PageBlockType.COLUMN,
			parent_block_id: list.id,
			row_id: rowId,
			order_index: index,
			style_config: { width_ratio: widthRatio },
		}),
	);

	let blocks = context.state.blocks.map((block) => {
		const index = blockIds.indexOf(block.id);
		return index >= 0
			? { ...block, parent_block_id: columns[index].id, order_index: 0 }
			: block;
	});
	blocks = [...blocks, list, ...columns];

	const siblings = siblingsOf(context.state.blocks, parentId, rowId);
	const before = siblings
		.slice(0, siblings.findIndex((block) => block.id === anchor.id))
		.filter((block) => !selectedIds.has(block.id));
	const after = siblings.filter((block) => !selectedIds.has(block.id)).slice(before.length);
	blocks = renumber(blocks, [...before, list, ...after]);

	for (const oldParent of oldParents) {
		if (oldParent !== parentId) blocks = tidyColumns(blocks, oldParent);
	}

	return ok(touch({ ...context.state, blocks }, context.now), list, 201);
};

const attachDatabaseView: Handler = (context, [id]) => {
	const block = findBlock(context.state, id);
	const updated: PageBlock = {
		...block,
		data_config: {
			...(block.data_config ?? {}),
			database_id: context.body.database_id,
			view_id: context.body.view_id,
		},
		updated_at: context.now,
	};
	const blocks = context.state.blocks.map((item) => (item.id === id ? updated : item));
	return ok({ ...context.state, blocks }, updated, 201);
};

function findDatabase(state: SandboxState, id: string): Database {
	return state.databases.find((database) => database.id === id) ?? notFound();
}

function findView(state: SandboxState, databaseId: string, viewId: string) {
	return (
		state.views.find((view) => view.id === viewId && view.databaseId === databaseId) ??
		notFound()
	);
}

function findRow(state: SandboxState, id: string): DatabaseRow {
	return state.rows.find((row) => row.id === id) ?? notFound();
}

function replaceDatabase(state: SandboxState, database: Database): SandboxState {
	return {
		...state,
		databases: state.databases.map((item) => (item.id === database.id ? database : item)),
	};
}

function replaceView(state: SandboxState, view: DatabaseViewDetail): SandboxState {
	return { ...state, views: state.views.map((item) => (item.id === view.id ? view : item)) };
}

function replaceRow(state: SandboxState, row: DatabaseRow): SandboxState {
	return { ...state, rows: state.rows.map((item) => (item.id === row.id ? row : item)) };
}

function nextPosition(positions: string[]): string {
	const numbers = positions.map(Number).filter(Number.isFinite);
	return String(numbers.length > 0 ? Math.max(...numbers) + 1 : 0);
}

function viewSummary(view: DatabaseViewDetail) {
	return {
		id: view.id,
		databaseId: view.databaseId,
		name: view.name,
		type: view.type,
		position: view.position,
	};
}

function withViewProperty(
	context: Context,
	view: DatabaseViewDetail,
	propertyId: string,
	patch: Partial<DatabaseViewProperty>,
): DatabaseViewDetail {
	const existing = view.properties.find((item) => item.propertyId === propertyId);
	const properties = existing
		? view.properties.map((item) =>
				item.propertyId === propertyId ? { ...item, ...patch } : item,
			)
		: [
				...view.properties,
				{
					id: context.newId(),
					propertyId,
					position: nextPosition(view.properties.map((item) => item.position)),
					visible: true,
					width: null,
					...patch,
				},
			];
	return { ...view, properties };
}

const createDatabase: Handler = (context) => {
	const id = context.newId();
	const property = (name: string, type: PropertyType, position: string, isHideable: boolean) => ({
		id: context.newId(),
		databaseId: id,
		name,
		type,
		isDefault: true,
		isHideable,
		position,
		options: [],
	});
	const properties: DatabaseProperty[] = [property("Name", "TITLE" as PropertyType, "0", false)];
	if (!context.body.title_only) {
		properties.push(
			property("Assignee", "PERSON" as PropertyType, "1", true),
			property("Due date", "DATE" as PropertyType, "2", true),
		);
	}
	const database: Database = {
		id,
		pageId: context.state.page.id,
		name: String(context.body.name ?? "Untitled").trim() || "Untitled",
		properties,
	};
	return ok({ ...context.state, databases: [...context.state.databases, database] }, database, 201);
};

const renameDatabase: Handler = (context, [databaseId]) => {
	const database = { ...findDatabase(context.state, databaseId), name: String(context.body.name ?? "") };
	return ok(replaceDatabase(context.state, database), { id: database.id, name: database.name });
};

const createView: Handler = (context, [databaseId]) => {
	findDatabase(context.state, databaseId);
	const view: DatabaseViewDetail = {
		id: context.newId(),
		databaseId,
		name: String(context.body.name ?? "View"),
		type: context.body.type as DatabaseViewType,
		position: nextPosition(
			context.state.views.filter((item) => item.databaseId === databaseId).map((item) => item.position),
		),
		properties: [],
		sorts: [],
		filters: [],
		groupBy: null,
	};
	return ok({ ...context.state, views: [...context.state.views, view] }, viewSummary(view), 201);
};

const renameView: Handler = (context, [databaseId, viewId]) => {
	const view = { ...findView(context.state, databaseId, viewId), name: String(context.body.name ?? "") };
	return ok(replaceView(context.state, view), viewSummary(view));
};

const duplicateView: Handler = (context, [databaseId, viewId]) => {
	const source = findView(context.state, databaseId, viewId);
	const view: DatabaseViewDetail = {
		...source,
		id: context.newId(),
		name: `${source.name} (copy)`,
		position: nextPosition(
			context.state.views.filter((item) => item.databaseId === databaseId).map((item) => item.position),
		),
		properties: source.properties.map((property) => ({ ...property, id: context.newId() })),
	};
	return ok({ ...context.state, views: [...context.state.views, view] }, viewSummary(view), 201);
};

const deleteView: Handler = (context, [databaseId, viewId]) => {
	findView(context.state, databaseId, viewId);
	return ok(
		{ ...context.state, views: context.state.views.filter((view) => view.id !== viewId) },
		{ id: viewId },
	);
};

function viewUpdate(
	update: (context: Context, view: DatabaseViewDetail, propertyId?: string) => DatabaseViewDetail,
): Handler {
	return (context, [databaseId, viewId, propertyId]) => {
		const view = update(context, findView(context.state, databaseId, viewId), propertyId);
		return ok(replaceView(context.state, view), view);
	};
}

const setViewVisibility = viewUpdate((context, view, propertyId) =>
	withViewProperty(context, view, propertyId!, { visible: Boolean(context.body.visible) }),
);

const setViewWidth = viewUpdate((context, view, propertyId) =>
	withViewProperty(context, view, propertyId!, {
		width: (context.body.width as number | null) ?? null,
	}),
);

const setViewSorts = viewUpdate((context, view) => ({
	...view,
	sorts: (context.body.sorts as DatabaseViewDetail["sorts"]) ?? [],
}));

const setViewFilters = viewUpdate((context, view) => ({
	...view,
	filters: (context.body.filters as DatabaseViewDetail["filters"]) ?? [],
}));

const setViewGroup = viewUpdate((context, view) => ({
	...view,
	groupBy: (context.body.propertyId as string | null) ?? null,
}));

const reorderViewProperties = viewUpdate((context, view) => {
	const ids = (context.body.propertyIds as string[]) ?? [];
	return ids.reduce(
		(current, propertyId, index) =>
			withViewProperty(context, current, propertyId, { position: String(index) }),
		view,
	);
});

const addProperty: Handler = (context, [databaseId]) => {
	const database = findDatabase(context.state, databaseId);
	const property: DatabaseProperty = {
		id: context.newId(),
		databaseId,
		name: String(context.body.name ?? "Property"),
		type: context.body.type as PropertyType,
		isDefault: false,
		isHideable: true,
		position: nextPosition(database.properties.map((item) => item.position)),
		options: [],
	};
	return ok(
		replaceDatabase(context.state, { ...database, properties: [...database.properties, property] }),
		property,
		201,
	);
};

function updateProperty(
	state: SandboxState,
	databaseId: string,
	propertyId: string,
	update: (property: DatabaseProperty) => DatabaseProperty,
) {
	const database = findDatabase(state, databaseId);
	const property = database.properties.find((item) => item.id === propertyId) ?? notFound();
	const updated = update(property);
	return {
		state: replaceDatabase(state, {
			...database,
			properties: database.properties.map((item) => (item.id === propertyId ? updated : item)),
		}),
		property: updated,
	};
}

const renameProperty: Handler = (context, [databaseId, propertyId]) => {
	const { state, property } = updateProperty(context.state, databaseId, propertyId, (item) => ({
		...item,
		name: String(context.body.name ?? item.name),
	}));
	return ok(state, property);
};

const deleteProperty: Handler = (context, [databaseId, propertyId]) => {
	const database = findDatabase(context.state, databaseId);
	const property = database.properties.find((item) => item.id === propertyId) ?? notFound();
	if (property.type === "TITLE") notFound();
	return ok(
		{
			...replaceDatabase(context.state, {
				...database,
				properties: database.properties.filter((item) => item.id !== propertyId),
			}),
			views: context.state.views.map((view) => ({
				...view,
				properties: view.properties.filter((item) => item.propertyId !== propertyId),
				sorts: view.sorts?.filter((item) => item.propertyId !== propertyId),
				filters: view.filters?.filter((item) => item.propertyId !== propertyId),
				groupBy: view.groupBy === propertyId ? null : view.groupBy,
			})),
			rows: context.state.rows.map((row) => ({
				...row,
				values: row.values.filter((value) => value.propertyId !== propertyId),
			})),
		},
		{ id: propertyId },
	);
};

const addOption: Handler = (context, [databaseId, propertyId]) => {
	const option = {
		id: context.newId(),
		name: String(context.body.name ?? ""),
		color: (context.body.color as string | null | undefined) ?? null,
		position: "",
	};
	const { state } = updateProperty(context.state, databaseId, propertyId, (property) => {
		option.position = nextPosition(property.options.map((item) => item.position));
		return { ...property, options: [...property.options, option] };
	});
	return ok(state, option, 201);
};

const updateOption: Handler = (context, [databaseId, propertyId, optionId]) => {
	let updated: unknown = null;
	const { state } = updateProperty(context.state, databaseId, propertyId, (property) => ({
		...property,
		options: property.options.map((option) => {
			if (option.id !== optionId) return option;
			const next = {
				...option,
				name: String(context.body.name ?? option.name),
				color:
					context.body.color === undefined
						? option.color
						: ((context.body.color as string | null) ?? null),
			};
			updated = next;
			return next;
		}),
	}));
	if (!updated) notFound();
	return ok(state, updated);
};

const deleteOption: Handler = (context, [databaseId, propertyId, optionId]) => {
	const { state } = updateProperty(context.state, databaseId, propertyId, (property) => ({
		...property,
		options: property.options.filter((option) => option.id !== optionId),
	}));
	const rows = state.rows.map((row) => ({
		...row,
		values: row.values.flatMap((value) => {
			if (value.propertyId !== propertyId) return [value];
			if (value.value === optionId) return [];
			if (Array.isArray(value.value)) {
				return [{ ...value, value: value.value.filter((item) => item !== optionId) }];
			}
			return [value];
		}),
	}));
	return ok({ ...state, rows }, { id: optionId });
};

const createRow: Handler = (context, [databaseId]) => {
	findDatabase(context.state, databaseId);
	const positions = context.state.rows
		.filter((row) => row.databaseId === databaseId)
		.map((row) => row.position ?? 0);
	const row: DatabaseRow = {
		id: context.newId(),
		databaseId,
		position: positions.length > 0 ? Math.max(...positions) + 1 : 1,
		parentRowId: (context.body.parentRowId as string | null | undefined) ?? null,
		values: [],
	};
	return ok({ ...context.state, rows: [...context.state.rows, row] }, row, 201);
};

const deleteRow: Handler = (context, [rowId]) => {
	findRow(context.state, rowId);
	return ok(
		{
			...context.state,
			rows: context.state.rows
				.filter((row) => row.id !== rowId)
				.map((row) => (row.parentRowId === rowId ? { ...row, parentRowId: null } : row)),
			blocks: context.state.blocks.filter((block) => block.row_id !== rowId),
		},
		null,
	);
};

const moveRow: Handler = (context, [rowId]) => {
	const row = findRow(context.state, rowId);
	const positionOf = (id: unknown) =>
		typeof id === "string" ? context.state.rows.find((item) => item.id === id)?.position : undefined;
	const previous = positionOf(context.body.previousRowId);
	const next = positionOf(context.body.nextRowId);
	const position =
		previous !== undefined && next !== undefined
			? (previous + next) / 2
			: previous !== undefined
				? previous + 1
				: next !== undefined
					? next - 1
					: (row.position ?? 0);
	return ok(replaceRow(context.state, { ...row, position }), { id: rowId, position });
};

const changeRowParent: Handler = (context, [rowId]) => {
	const row = findRow(context.state, rowId);
	const parentRowId = (context.body.parentRowId as string | null | undefined) ?? null;
	return ok(replaceRow(context.state, { ...row, parentRowId }), { id: rowId, parentRowId });
};

const setRowValue: Handler = (context, [rowId, propertyId]) => {
	const row = findRow(context.state, rowId);
	const value = context.body.value;
	const existing = row.values.find((item) => item.propertyId === propertyId);
	const stored = existing
		? { ...existing, value }
		: { id: context.newId(), propertyId, value };
	const values = existing
		? row.values.map((item) => (item.propertyId === propertyId ? stored : item))
		: [...row.values, stored];
	return ok(replaceRow(context.state, { ...row, values }), {
		id: stored.id,
		rowId,
		propertyId,
		value,
	});
};

const clearRowValue: Handler = (context, [rowId, propertyId]) => {
	const row = findRow(context.state, rowId);
	return ok(
		replaceRow(context.state, {
			...row,
			values: row.values.filter((item) => item.propertyId !== propertyId),
		}),
		null,
	);
};

const updatePage: Handler = (context) => {
	const allowed = ["title", "icon", "cover_url"];
	const patch = Object.fromEntries(
		Object.entries(context.body).filter(([key]) => allowed.includes(key)),
	);
	const page = { ...context.state.page, ...patch, updatedAt: context.now };
	return ok({ ...context.state, page }, page);
};

const read = (select: (context: Context, params: string[]) => unknown): Handler =>
	(context, params) => ok(context.state, select(context, params));

const ID = "([^/]+)";

const routes: [string, RegExp, Handler][] = [
	["GET", new RegExp(`^/page/${ID}$`), read(({ state }, [id]) => (id === state.page.id ? state.page : notFound()))],
	["PATCH", new RegExp(`^/page/${ID}$`), updatePage],
	["GET", new RegExp(`^/page/workspace/${ID}$`), read(({ state }) => [state.page])],
	["GET", new RegExp(`^/page/workspace/${ID}/search$`), read(() => [])],
	["GET", new RegExp(`^/page/workspace/${ID}/mention-titles$`), read(() => ({}))],
	["GET", new RegExp(`^/page/workspace/${ID}/database-mention-titles$`), read(({ state }) =>
		Object.fromEntries(
			state.databases.map((database) => [
				database.id,
				{ databaseId: database.id, name: database.name, pageId: database.pageId },
			]),
		),
	)],
	["GET", new RegExp(`^/page/workspace/${ID}/databases$`), read(({ state }) =>
		state.databases.map((database) => ({
			id: database.id,
			pageId: database.pageId,
			name: database.name,
			deletedAt: null,
		})),
	)],
	["GET", new RegExp(`^/page/workspace/${ID}/databases/trash$`), read(() => [])],
	["GET", new RegExp(`^/page/${ID}/access$`), read(() => ({
		effectiveAccessLevel: "VIEWER",
		canPublish: false,
	}))],
	["GET", new RegExp(`^/page/${ID}/mention-candidates$`), read(() => [])],
	["GET", new RegExp(`^/page/${ID}/comments/block-counts$`), read(() => ({}))],
	["GET", new RegExp(`^/workspace-members/${ID}/people$`), read(() => [])],

	["GET", new RegExp(`^/pageBlock/page/${ID}$`), read(({ state }) =>
		state.blocks.filter((block) => !block.row_id),
	)],
	["GET", new RegExp(`^/pageBlock/row/${ID}$`), read(({ state }, [rowId]) =>
		state.blocks.filter((block) => block.row_id === rowId),
	)],
	["POST", /^\/pageBlock$/, createBlock],
	["POST", /^\/pageBlock\/columns$/, createColumns],
	["GET", new RegExp(`^/pageBlock/${ID}$`), read(({ state }, [id]) => findBlock(state, id))],
	["PATCH", new RegExp(`^/pageBlock/${ID}$`), updateBlock],
	["DELETE", new RegExp(`^/pageBlock/${ID}$`), deleteBlock],
	["PATCH", new RegExp(`^/pageBlock/${ID}/move$`), moveBlock],
	["POST", new RegExp(`^/pageBlock/${ID}/duplicate$`), duplicateBlock],
	["POST", new RegExp(`^/pageBlock/${ID}/database-views$`), attachDatabaseView],

	["POST", new RegExp(`^/pages/${ID}/databases$`), createDatabase],
	["GET", new RegExp(`^/databases/${ID}$`), read(({ state }, [id]) => findDatabase(state, id))],
	["PATCH", new RegExp(`^/databases/${ID}$`), renameDatabase],
	["GET", new RegExp(`^/databases/${ID}/views$`), read(({ state }, [id]) =>
		state.views
			.filter((view) => view.databaseId === id)
			.sort((left, right) => Number(left.position) - Number(right.position))
			.map(viewSummary),
	)],
	["POST", new RegExp(`^/databases/${ID}/views$`), createView],
	["GET", new RegExp(`^/databases/${ID}/views/${ID}$`), read(({ state }, [id, viewId]) =>
		findView(state, id, viewId),
	)],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}$`), renameView],
	["DELETE", new RegExp(`^/databases/${ID}/views/${ID}$`), deleteView],
	["POST", new RegExp(`^/databases/${ID}/views/${ID}/duplicate$`), duplicateView],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/properties/order$`), reorderViewProperties],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/properties/${ID}/visibility$`), setViewVisibility],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/properties/${ID}/width$`), setViewWidth],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/sorts$`), setViewSorts],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/filters$`), setViewFilters],
	["PATCH", new RegExp(`^/databases/${ID}/views/${ID}/group$`), setViewGroup],
	["GET", new RegExp(`^/databases/${ID}/rows$`), read(({ state }, [id]) =>
		state.rows
			.filter((row) => row.databaseId === id)
			.sort((left, right) => (left.position ?? 0) - (right.position ?? 0)),
	)],
	["GET", new RegExp(`^/databases/${ID}/rows/people$`), read(() => [])],
	["POST", new RegExp(`^/databases/${ID}/rows$`), createRow],
	["POST", new RegExp(`^/databases/${ID}/properties$`), addProperty],
	["PATCH", new RegExp(`^/databases/${ID}/properties/${ID}$`), renameProperty],
	["DELETE", new RegExp(`^/databases/${ID}/properties/${ID}$`), deleteProperty],
	["POST", new RegExp(`^/databases/${ID}/properties/${ID}/options$`), addOption],
	["PATCH", new RegExp(`^/databases/${ID}/properties/${ID}/options/${ID}$`), updateOption],
	["DELETE", new RegExp(`^/databases/${ID}/properties/${ID}/options/${ID}$`), deleteOption],
	["GET", new RegExp(`^/databases/${ID}/calendar-feed$`), read(() => null)],
	["GET", new RegExp(`^/databases/${ID}/google-calendar-sync$`), read(() => ({
		connected: false,
		googleEmail: null,
		connectionError: null,
		sync: null,
	}))],

	["GET", new RegExp(`^/database-rows/${ID}$`), read(({ state }, [id]) => findRow(state, id))],
	["DELETE", new RegExp(`^/database-rows/${ID}$`), deleteRow],
	["PATCH", new RegExp(`^/database-rows/${ID}/position$`), moveRow],
	["PATCH", new RegExp(`^/database-rows/${ID}/parent$`), changeRowParent],
	["PATCH", new RegExp(`^/database-rows/${ID}/values/${ID}$`), setRowValue],
	["DELETE", new RegExp(`^/database-rows/${ID}/values/${ID}$`), clearRowValue],
];

export function handleSandboxRequest(
	state: SandboxState,
	request: SandboxRequest,
	newId: () => string = () => crypto.randomUUID(),
): SandboxResponse | null {
	const method = request.method.toUpperCase();
	const path = request.path.split("?")[0].replace(/\/+$/, "");
	const isSandbox = path === "/pageBlock" || path === "/pageBlock/columns"
		? isSandboxPath(state, `/${String((request.body as Body | undefined)?.page_id ?? "")}`)
		: isSandboxPath(state, path);

	if (!isSandbox) return null;

	const context: Context = {
		state,
		body: (request.body as Body | undefined) ?? {},
		newId,
		now: new Date().toISOString(),
	};

	for (const [routeMethod, pattern, handler] of routes) {
		if (routeMethod !== method) continue;
		const match = pattern.exec(path);
		if (!match) continue;
		try {
			return handler(context, match.slice(1).map(decodeURIComponent));
		} catch (error) {
			if (error instanceof SandboxNotFound) break;
			throw error;
		}
	}

	return { status: 404, data: { message: "Not available in the template demo" }, state };
}
