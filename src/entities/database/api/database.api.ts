import instance from "@/shared/api/api-client";

import { ApiResponse } from "@/shared/api";
import type {
	CalendarFeed,
	GoogleCalendarSyncStatus,
	Database,
	ImportColumnMapping,
	ImportCsvAsDatabaseResult,
	ImportCsvTarget,
	ImportDatabaseRowsResult,
	DatabasePerson,
	DatabaseProperty,
	DatabaseRow,
	DatabaseView,
	DatabaseViewDetail,
	DatabaseViewFilter,
	DatabaseViewSort,
	DatabaseViewType,
	PropertyOption,
	PropertyType,
	SetDatabaseRowValueResponse,
} from "../model/database.types";

const DATABASE_API = "/databases";

function getShareHeaders(shareToken?: string) {
	if (!shareToken) {
		return undefined;
	}

	return {
		"X-Page-Share-Token": shareToken,
	};
}

export const databaseApi = {
	createDatabase: async (
		pageId: string,
		input: {
			name: string;
			title_only?: boolean;
		},
	): Promise<Database> => {
		const response = await instance.post<ApiResponse<Database>>(
			`/pages/${pageId}/databases`,
			input,
		);

		return response.data.data;
	},
	getById: async (
		databaseId: string,
		signal?: AbortSignal,
		shareToken?: string,
	): Promise<Database> => {
		const response = await instance.get<ApiResponse<Database>>(
			`${DATABASE_API}/${databaseId}`,
			{
				signal,
				headers: getShareHeaders(shareToken),
			},
		);

		return response.data.data;
	},

	getViews: async (
		databaseId: string,
		signal?: AbortSignal,
		shareToken?: string,
	): Promise<DatabaseView[]> => {
		const response = await instance.get<ApiResponse<DatabaseView[]>>(
			`${DATABASE_API}/${databaseId}/views`,
			{
				signal,
				headers: getShareHeaders(shareToken),
			},
		);

		return response.data.data;
	},

	getViewById: async (
		databaseId: string,
		viewId: string,
		signal?: AbortSignal,
		shareToken?: string,
	): Promise<DatabaseViewDetail> => {
		const response = await instance.get<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}`,
			{
				signal,
				headers: getShareHeaders(shareToken),
			},
		);

		return response.data.data;
	},

	getRows: async (
		databaseId: string,
		signal?: AbortSignal,
		shareToken?: string,
	): Promise<DatabaseRow[]> => {
		const response = await instance.get<ApiResponse<DatabaseRow[]>>(
			`${DATABASE_API}/${databaseId}/rows`,
			{
				signal,
				headers: getShareHeaders(shareToken),
			},
		);

		return response.data.data;
	},

	getPeople: async (
		databaseId: string,
		signal?: AbortSignal,
		shareToken?: string,
	): Promise<DatabasePerson[]> => {
		const response = await instance.get<ApiResponse<DatabasePerson[]>>(
			`${DATABASE_API}/${databaseId}/rows/people`,
			{
				signal,
				headers: getShareHeaders(shareToken),
			},
		);

		return response.data.data;
	},

	createRow: async (
		databaseId: string,
		parentRowId: string | null = null,
	): Promise<DatabaseRow> => {
		const response = await instance.post<ApiResponse<DatabaseRow>>(
			`${DATABASE_API}/${databaseId}/rows`,
			{ parentRowId },
		);

		return response.data.data;
	},

	importRows: async (
		databaseId: string,
		file: File,
		options: { mapping: ImportColumnMapping[] | null; dryRun: boolean },
	): Promise<ImportDatabaseRowsResult> => {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("dryRun", String(options.dryRun));
		formData.append(
			"timeZone",
			Intl.DateTimeFormat().resolvedOptions().timeZone,
		);
		if (options.mapping) {
			formData.append("mapping", JSON.stringify(options.mapping));
		}

		const response = await instance.post<ApiResponse<ImportDatabaseRowsResult>>(
			`${DATABASE_API}/${databaseId}/rows/import`,
			formData,
		);

		return response.data.data;
	},

	importCsvAsDatabase: async (
		pageId: string,
		file: File,
		options: {
			target: ImportCsvTarget;
			mapping: ImportColumnMapping[] | null;
			dryRun: boolean;
		},
	): Promise<ImportCsvAsDatabaseResult> => {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("target", options.target);
		formData.append("dryRun", String(options.dryRun));
		formData.append(
			"timeZone",
			Intl.DateTimeFormat().resolvedOptions().timeZone,
		);
		if (options.mapping) {
			formData.append("mapping", JSON.stringify(options.mapping));
		}

		const response = await instance.post<ApiResponse<ImportCsvAsDatabaseResult>>(
			`/page/${pageId}/import-csv`,
			formData,
		);

		return response.data.data;
	},

	/** `null` moves the row back to the top level. */
	changeRowParent: async (
		rowId: string,
		parentRowId: string | null,
	): Promise<{ id: string; parentRowId: string | null }> => {
		const response = await instance.patch<
			ApiResponse<{ id: string; parentRowId: string | null }>
		>(`/database-rows/${rowId}/parent`, { parentRowId });

		return response.data.data;
	},

	/** One task; its `databaseId` tells which database to load. */
	getRow: async (rowId: string, signal?: AbortSignal): Promise<DatabaseRow> => {
		const response = await instance.get<ApiResponse<DatabaseRow>>(
			`/database-rows/${rowId}`,
			{ signal },
		);

		return response.data.data;
	},

	deleteRow: async (rowId: string): Promise<void> => {
		await instance.delete(`/database-rows/${rowId}`);
	},

	moveRow: async (
		rowId: string,
		input: { previousRowId: string | null; nextRowId: string | null },
	): Promise<{ id: string; position: number }> => {
		const response = await instance.patch<
			ApiResponse<{ id: string; position: number }>
		>(`/database-rows/${rowId}/position`, input);

		return response.data.data;
	},

	setRowValue: async (
		rowId: string,
		propertyId: string,
		value: unknown,
	): Promise<SetDatabaseRowValueResponse> => {
		const response = await instance.patch<
			ApiResponse<SetDatabaseRowValueResponse>
		>(`/database-rows/${rowId}/values/${propertyId}`, {
			value,
		});

		return response.data.data;
	},

	clearRowValue: async (rowId: string, propertyId: string): Promise<void> => {
		await instance.delete(`/database-rows/${rowId}/values/${propertyId}`);
	},

	addProperty: async (
		databaseId: string,
		input: {
			name: string;
			type: PropertyType;
		},
	): Promise<DatabaseProperty> => {
		const response = await instance.post<ApiResponse<DatabaseProperty>>(
			`${DATABASE_API}/${databaseId}/properties`,
			input,
		);

		return response.data.data;
	},

	renameProperty: async (
		databaseId: string,
		propertyId: string,
		name: string,
	): Promise<DatabaseProperty> => {
		const response = await instance.patch<ApiResponse<DatabaseProperty>>(
			`${DATABASE_API}/${databaseId}/properties/${propertyId}`,
			{
				name,
			},
		);

		return response.data.data;
	},

	deleteProperty: async (
		databaseId: string,
		propertyId: string,
	): Promise<{ id: string }> => {
		const response = await instance.delete<ApiResponse<{ id: string }>>(
			`${DATABASE_API}/${databaseId}/properties/${propertyId}`,
		);

		return response.data.data;
	},

	renameDatabase: async (
		databaseId: string,
		name: string,
	): Promise<{ id: string; name: string }> => {
		const response = await instance.patch<
			ApiResponse<{ id: string; name: string }>
		>(`${DATABASE_API}/${databaseId}`, { name });

		return response.data.data;
	},

	renameView: async (
		databaseId: string,
		viewId: string,
		name: string,
	): Promise<DatabaseView> => {
		const response = await instance.patch<ApiResponse<DatabaseView>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}`,
			{
				name,
			},
		);

		return response.data.data;
	},

	createView: async (
		databaseId: string,
		input: {
			name: string;
			type: DatabaseViewType;
		},
	): Promise<DatabaseView> => {
		const response = await instance.post<ApiResponse<DatabaseView>>(
			`${DATABASE_API}/${databaseId}/views`,
			input,
		);

		return response.data.data;
	},

	duplicateView: async (
		databaseId: string,
		viewId: string,
	): Promise<DatabaseView> => {
		const response = await instance.post<ApiResponse<DatabaseView>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/duplicate`,
		);

		return response.data.data;
	},

	deleteView: async (
		databaseId: string,
		viewId: string,
	): Promise<{ id: string }> => {
		const response = await instance.delete<ApiResponse<{ id: string }>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}`,
		);

		return response.data.data;
	},

	setViewPropertyVisibility: async (
		databaseId: string,
		viewId: string,
		propertyId: string,
		visible: boolean,
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/properties/${propertyId}/visibility`,
			{ visible },
		);

		return response.data.data;
	},

	setViewPropertyWidth: async (
		databaseId: string,
		viewId: string,
		propertyId: string,
		width: number | null,
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/properties/${propertyId}/width`,
			{ width },
		);

		return response.data.data;
	},

	setViewSorts: async (
		databaseId: string,
		viewId: string,
		sorts: DatabaseViewSort[],
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/sorts`,
			{ sorts },
		);

		return response.data.data;
	},

	reorderViewProperties: async (
		databaseId: string,
		viewId: string,
		propertyIds: string[],
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/properties/order`,
			{ propertyIds },
		);

		return response.data.data;
	},

	setViewGroup: async (
		databaseId: string,
		viewId: string,
		propertyId: string | null,
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/group`,
			{ propertyId },
		);

		return response.data.data;
	},

	setViewFilters: async (
		databaseId: string,
		viewId: string,
		filters: DatabaseViewFilter[],
	): Promise<DatabaseViewDetail> => {
		const response = await instance.patch<ApiResponse<DatabaseViewDetail>>(
			`${DATABASE_API}/${databaseId}/views/${viewId}/filters`,
			{ filters },
		);

		return response.data.data;
	},

	addPropertyOption: async (
		databaseId: string,
		propertyId: string,
		input: {
			name: string;
			color?: string | null;
		},
	): Promise<PropertyOption> => {
		const response = await instance.post<ApiResponse<PropertyOption>>(
			`${DATABASE_API}/${databaseId}/properties/${propertyId}/options`,
			input,
		);

		return response.data.data;
	},

	updatePropertyOption: async (
		databaseId: string,
		propertyId: string,
		optionId: string,
		input: {
			name: string;
			color?: string | null;
		},
	): Promise<PropertyOption> => {
		const response = await instance.patch<ApiResponse<PropertyOption>>(
			`${DATABASE_API}/${databaseId}/properties/${propertyId}/options/${optionId}`,
			input,
		);

		return response.data.data;
	},

	deletePropertyOption: async (
		databaseId: string,
		propertyId: string,
		optionId: string,
	): Promise<{ id: string }> => {
		const response = await instance.delete<ApiResponse<{ id: string }>>(
			`${DATABASE_API}/${databaseId}/properties/${propertyId}/options/${optionId}`,
		);

		return response.data.data;
	},

	getCalendarFeed: async (databaseId: string): Promise<CalendarFeed | null> => {
		const response = await instance.get<ApiResponse<CalendarFeed | null>>(
			`${DATABASE_API}/${databaseId}/calendar-feed`,
		);

		return response.data.data;
	},

	upsertCalendarFeed: async (
		databaseId: string,
		datePropertyId: string,
	): Promise<CalendarFeed> => {
		const response = await instance.put<ApiResponse<CalendarFeed>>(
			`${DATABASE_API}/${databaseId}/calendar-feed`,
			{ datePropertyId },
		);

		return response.data.data;
	},

	revokeCalendarFeed: async (databaseId: string): Promise<void> => {
		await instance.delete(`${DATABASE_API}/${databaseId}/calendar-feed`);
	},

	getGoogleCalendarSync: async (
		databaseId: string,
	): Promise<GoogleCalendarSyncStatus> => {
		const response = await instance.get<ApiResponse<GoogleCalendarSyncStatus>>(
			`${DATABASE_API}/${databaseId}/google-calendar-sync`,
		);

		return response.data.data;
	},

	upsertGoogleCalendarSync: async (
		databaseId: string,
		body: { datePropertyId: string; assignedToMeOnly?: boolean },
	): Promise<GoogleCalendarSyncStatus> => {
		const response = await instance.put<ApiResponse<GoogleCalendarSyncStatus>>(
			`${DATABASE_API}/${databaseId}/google-calendar-sync`,
			body,
		);

		return response.data.data;
	},

	deleteGoogleCalendarSync: async (databaseId: string): Promise<void> => {
		await instance.delete(`${DATABASE_API}/${databaseId}/google-calendar-sync`);
	},

	runGoogleCalendarSync: async (databaseId: string): Promise<void> => {
		await instance.post(`${DATABASE_API}/${databaseId}/google-calendar-sync/run`);
	},

	getGoogleCalendarAuthorizeUrl: async (returnTo: string): Promise<string> => {
		const response = await instance.post<ApiResponse<{ url: string }>>(
			"/integrations/google-calendar/authorize-url",
			{ returnTo },
		);

		return response.data.data.url;
	},

	disconnectGoogleCalendar: async (): Promise<void> => {
		await instance.delete("/integrations/google-calendar");
	},
};

export const calendarFeedUrl = (token: string) =>
	`${process.env.NEXT_PUBLIC_API_URL}/calendar-feeds/${token}.ics`;
