import { ApiResponse } from "@/shared/api";
import instance from "@/shared/api/api-client";

import type {
	WorkspaceExport,
	WorkspaceExportDownloadUrl,
} from "../model/workspace-export.types";

const exportsPath = (workspaceId: string) =>
	`/workspaces/${workspaceId}/exports`;

export const workspaceExportApi = {
	list: async (
		workspaceId: string,
		signal?: AbortSignal,
	): Promise<WorkspaceExport[]> => {
		const response = await instance.get<ApiResponse<WorkspaceExport[]>>(
			exportsPath(workspaceId),
			{ signal },
		);

		return response.data.data;
	},

	request: async (workspaceId: string): Promise<WorkspaceExport> => {
		const response = await instance.post<ApiResponse<WorkspaceExport>>(
			exportsPath(workspaceId),
		);

		return response.data.data;
	},

	createDownloadUrl: async (
		workspaceId: string,
		exportId: string,
	): Promise<WorkspaceExportDownloadUrl> => {
		const response = await instance.get<
			ApiResponse<WorkspaceExportDownloadUrl>
		>(`${exportsPath(workspaceId)}/${exportId}/download`);

		return response.data.data;
	},
};
