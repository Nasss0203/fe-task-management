"use client";

import { useTranslations } from "next-intl";
import {
	type QueryClient,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import {
	DatabaseViewType,
	PropertyType,
} from "@/entities/database/model/database.types";

import { databaseApi } from "@/entities/database/api/database.api";
import { pageBlockApi } from "@/entities/page-block/api/page-block.api";

import {
	isDatabaseListQuery,
	pageKeys,
} from "@/entities/page/model/page.queries";

import {
	PageBlockJson,
	PageBlockStyleConfig,
	PageBlockType,
} from "@/entities/page-block/model/page-block.types";

import { usePageBlockRowId } from "./page-block-row-scope";

import { Page } from "@/entities/page/model/page.types";
import { pageBlockKeys } from "./page-block.queries";

/** The list a block lives in: a task's content when `rowId` is set, else the page's. */
export function blockListKey(
	pageId: string,
	shareToken?: string,
	rowId?: string | null,
) {
	if (rowId) {
		return shareToken
			? pageBlockKeys.sharedByRow(rowId, shareToken)
			: pageBlockKeys.byRow(rowId);
	}
	return shareToken
		? pageBlockKeys.sharedByPage(pageId, shareToken)
		: pageBlockKeys.byPage(pageId);
}

/** The server marks the Page edited on every block write; mirror it without refetching the Page. */
function markPageEdited(
	queryClient: QueryClient,
	pageId: string,
	shareToken?: string,
) {
	const updatedAt = new Date().toISOString();
	for (const key of [
		pageKeys.detail(pageId),
		...(shareToken ? [pageKeys.sharedDetail(pageId, shareToken)] : []),
	]) {
		queryClient.setQueryData<Page>(key, (page) =>
			page ? { ...page, updatedAt } : page,
		);
	}
}

function useNotifyBlockWriteError() {
	const t = useTranslations("blocks");

	return (shareToken?: string) => {
		toast.error(shareToken ? t("saveFailedShared") : t("saveFailed"));
	};
}

// Tên view đầu tiên theo kiểu, giống khi bấm "+" thêm view
const FIRST_VIEW_NAMES: Record<DatabaseViewType, string> = {
	[DatabaseViewType.TABLE]: "Table",
	[DatabaseViewType.BOARD]: "Board",
	[DatabaseViewType.CALENDAR]: "Calendar",
	[DatabaseViewType.LIST]: "List",
};

async function createDatabaseWithView(
	pageId: string,
	name: string,
	viewType: DatabaseViewType,
	titleOnly?: boolean,
) {
	const database = await databaseApi.createDatabase(pageId, {
		name,
		title_only: titleOnly,
	});

	if (viewType === DatabaseViewType.BOARD) {
		await databaseApi.addProperty(database.id, {
			name: "Status",
			type: PropertyType.STATUS,
		});
	}

	const view = await databaseApi.createView(database.id, {
		name: FIRST_VIEW_NAMES[viewType],
		type: viewType,
	});

	return { database, view };
}

interface CreateDatabaseBlockInput {
	pageId: string;
	parentBlockId?: string | null;
	afterBlockId?: string | null;
	name?: string;
	viewType?: DatabaseViewType;
}
async function createDatabaseWithBlock(
	{
		pageId,
		parentBlockId,
		afterBlockId,
		name = "Untitled",
		viewType = DatabaseViewType.TABLE,
	}: CreateDatabaseBlockInput,
	titleOnly = false,
) {
	const { database, view } = await createDatabaseWithView(
		pageId,
		name,
		viewType,
		titleOnly,
	);

	const block = await pageBlockApi.create({
		page_id: pageId,

		parent_block_id: parentBlockId ?? null,

		after_block_id: afterBlockId ?? null,

		type: PageBlockType.DATABASE_VIEW,

		content: {},
		style_config: {},
		data_config: {},
	});

	const attachedBlock = await pageBlockApi.attachDatabaseView(block.id, {
		database_id: database.id,
		view_id: view.id,
	});

	return {
		database,
		view,
		block: attachedBlock,
	};
}

export function useCreateDatabaseBlock() {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: CreateDatabaseBlockInput) =>
			createDatabaseWithBlock(input),

		onSuccess: async (_, variables) => {
			markPageEdited(queryClient, variables.pageId);
			await Promise.all([
				queryClient.invalidateQueries({
					queryKey: pageBlockKeys.byPage(variables.pageId),
				}),
				queryClient.invalidateQueries({
					predicate: isDatabaseListQuery,
				}),
			]);
		},

		onError: () => notifyBlockWriteError(),
	});
}

interface CreatePageBlockInput {
	pageId: string;
	parentBlockId?: string | null;
	afterBlockId?: string | null;
	type: PageBlockType;
	content?: PageBlockJson;
	styleConfig?: PageBlockJson;
	dataConfig?: PageBlockJson;
}

export function useCreatePageBlock(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "create", shareToken ?? null],
		mutationFn: ({
			pageId,
			parentBlockId = null,
			afterBlockId,
			type,
			content = {},
			styleConfig = {},
			dataConfig = {},
		}: CreatePageBlockInput) =>
			pageBlockApi.create(
				{
					page_id: pageId,
					row_id: rowId,
					parent_block_id: parentBlockId,
					after_block_id: afterBlockId,
					type,
					content,
					style_config: styleConfig,
					data_config: dataConfig,
				},
				shareToken,
			),

		onSuccess: async (_, variables) => {
			markPageEdited(queryClient, variables.pageId, shareToken);
			await queryClient.invalidateQueries({
				queryKey: blockListKey(variables.pageId, shareToken, rowId),
				exact: true,
			});
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

interface UpdatePageBlockInput {
	blockId: string;
	pageId: string;

	type?: PageBlockType;
	title?: string | null;
	content?: PageBlockJson;
	styleConfig?: PageBlockStyleConfig;
	dataConfig?: PageBlockJson;
	isOpen?: boolean;
}

export function useUpdatePageBlock(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "update", shareToken ?? null],
		mutationFn: ({
			blockId,
			type,
			title,
			content,
			styleConfig,
			dataConfig,
			isOpen,
		}: UpdatePageBlockInput) =>
			pageBlockApi.update(
				blockId,
				{
					type,
					title,
					content,
					style_config: styleConfig,
					data_config: dataConfig,
					is_open: type === PageBlockType.MERMAID ? true : isOpen,
				},
				shareToken,
			),

		onSuccess: async (_, variables) => {
			markPageEdited(queryClient, variables.pageId, shareToken);
			await queryClient.invalidateQueries({
				queryKey: blockListKey(variables.pageId, shareToken, rowId),
				exact: true,
			});
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

interface TransformToDatabaseBlockInput {
	blockId: string;
	pageId: string;
	name?: string;
	viewType?: DatabaseViewType;
	styleConfig?: PageBlockStyleConfig;
}

export function useTransformToDatabaseBlock() {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			blockId,
			pageId,
			name = "Untitled",
			viewType = DatabaseViewType.TABLE,
			styleConfig = null,
		}: TransformToDatabaseBlockInput) => {
			// 1. Tạo Database
			// 2. Tạo view đầu tiên theo kiểu đã chọn (mặc định Table)
			const { database, view } = await createDatabaseWithView(
				pageId,
				name,
				viewType,
			);

			// 3. Biến chính TEXT block "/" thành DATABASE_VIEW
			await pageBlockApi.update(blockId, {
				type: PageBlockType.DATABASE_VIEW,
				content: null,
				style_config: styleConfig,
				data_config: null,
				is_open: true,
			});

			// 4. Gắn Database + View vào chính block đó
			const block = await pageBlockApi.attachDatabaseView(blockId, {
				database_id: database.id,
				view_id: view.id,
			});

			return {
				database,
				view,
				block,
			};
		},

		onSuccess: (_, variables) => {
			markPageEdited(queryClient, variables.pageId);
			queryClient.invalidateQueries({
				queryKey: pageBlockKeys.byPage(variables.pageId),
			});

			queryClient.invalidateQueries({
				predicate: isDatabaseListQuery,
			});
		},

		onError: () => notifyBlockWriteError(),
	});
}

interface CreatePageBlockColumnsInput {
	pageId: string;
	parentBlockId: string | null;
	/** How many columns the row gets (2–5). */
	count: number;
	/** An existing block that becomes the first column ("Turn into", "/" in a text). */
	blockId?: string;
	/** Otherwise the row goes right after this block (null = top of the page). */
	afterBlockId?: string | null;
}

/**
 * "2 columns" / "3 columns": adds an empty text block for every column that
 * has no block yet, then puts them side by side in one request.
 */
export function useCreatePageBlockColumns(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "columns", shareToken ?? null],
		mutationFn: async ({
			pageId,
			parentBlockId,
			count,
			blockId,
			afterBlockId = null,
		}: CreatePageBlockColumnsInput) => {
			const blockIds = blockId ? [blockId] : [];
			let after = blockId ?? afterBlockId;

			while (blockIds.length < count) {
				const created = await pageBlockApi.create(
					{
						page_id: pageId,
						row_id: rowId,
						parent_block_id: parentBlockId,
						after_block_id: after,
						type: PageBlockType.TEXT,
						content: { text: "" },
					},
					shareToken,
				);
				blockIds.push(created.id);
				after = created.id;
			}

			await pageBlockApi.createColumns(
				{ page_id: pageId, block_ids: blockIds },
				shareToken,
			);
			// The first column's block, to put the cursor there.
			return blockIds[0];
		},

		// Refresh even after a failure: empty blocks may already exist.
		onSettled: async (_, __, variables) => {
			await queryClient.invalidateQueries({
				queryKey: blockListKey(variables.pageId, shareToken, rowId),
				exact: true,
			});
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

interface WrapInSectionInput {
	blockId: string;
	pageId: string;
	parentBlockId: string | null;
}

export function useWrapInSection(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "wrap-section", shareToken ?? null],
		mutationFn: async ({
			blockId,
			pageId,
			parentBlockId,
		}: WrapInSectionInput) => {
			const section = await pageBlockApi.create(
				{
					page_id: pageId,
					row_id: rowId,
					parent_block_id: parentBlockId,
					after_block_id: blockId,
					type: PageBlockType.SECTION,
					content: { title: "", description: "" },
				},
				shareToken,
			);
			await pageBlockApi.move(
				blockId,
				{ target_parent_block_id: section.id, target_order_index: 0 },
				shareToken,
			);
			return section.id;
		},

		onSettled: async (_, __, variables) => {
			await queryClient.invalidateQueries({
				queryKey: blockListKey(variables.pageId, shareToken, rowId),
				exact: true,
			});
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

interface DuplicatePageBlockInput {
	blockId: string;
	pageId: string;
}

export function useDuplicatePageBlock(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "duplicate", shareToken ?? null],
		mutationFn: ({ blockId }: DuplicatePageBlockInput) =>
			pageBlockApi.duplicate(blockId, shareToken),

		onSuccess: async (_, variables) => {
			await queryClient.invalidateQueries({
				queryKey: blockListKey(variables.pageId, shareToken, rowId),
				exact: true,
			});
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

interface DeletePageBlockInput {
	blockId: string;
	pageId: string;
}

export function useDeletePageBlock(shareToken?: string) {
	const notifyBlockWriteError = useNotifyBlockWriteError();
	const queryClient = useQueryClient();
	const rowId = usePageBlockRowId();

	return useMutation({
		mutationKey: [...pageBlockKeys.all, "delete", shareToken ?? null],
		mutationFn: ({ blockId }: DeletePageBlockInput) =>
			pageBlockApi.delete(blockId, shareToken),

		onSuccess: async (_, variables) => {
			markPageEdited(queryClient, variables.pageId, shareToken);
			await Promise.all([
				queryClient.invalidateQueries({
					queryKey: blockListKey(variables.pageId, shareToken, rowId),
					exact: true,
				}),
				// The deleted block (or its children) may hold a database → moves it to Trash.
				queryClient.invalidateQueries({
					predicate: isDatabaseListQuery,
				}),
			]);
		},
		onError: () => notifyBlockWriteError(shareToken),
	});
}

export function useResolveBookmarkMetadata() {
	return useMutation({
		mutationFn: (url: string) =>
			pageBlockApi.resolveBookmarkMetadata({
				url,
			}),
	});
}
