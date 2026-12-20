import { ApiResponse } from "@/shared/api";
import instance from "@/shared/api/api-client";
import type {
	CreateWorkspaceInput,
	DeletedWorkspace,
	Workspace,
	WorkspaceAccess,
	WorkspaceOverview,
	WorkspaceStarterDefinition,
} from "../model/workspace.types";

const WORKSPACE_API = "/workspaces";

export const workspaceApi = {
	getAll: async (signal?: AbortSignal): Promise<Workspace[]> => {
		const response = await instance.get<ApiResponse<Workspace[]>>(
			WORKSPACE_API,
			{
				signal,
			},
		);

		return response.data.data;
	},

	getById: async (
		workspaceId: string,
		signal?: AbortSignal,
	): Promise<Workspace> => {
		const response = await instance.get<ApiResponse<Workspace>>(
			`${WORKSPACE_API}/${workspaceId}`,
			{
				signal,
			},
		);

		return response.data.data;
	},

	getAccess: async (
		workspaceId: string,
		signal?: AbortSignal,
	): Promise<WorkspaceAccess> => {
		const response = await instance.get<ApiResponse<WorkspaceAccess>>(
			`${WORKSPACE_API}/${workspaceId}/access`,
			{
				signal,
			},
		);

		return response.data.data;
	},

	getOverview: async (
		workspaceId: string,
		signal?: AbortSignal,
	): Promise<WorkspaceOverview> => {
		const response = await instance.get<ApiResponse<WorkspaceOverview>>(
			`${WORKSPACE_API}/${workspaceId}/overview`,
			{ signal },
		);

		return response.data.data;
	},

	getStarters: async (
		signal?: AbortSignal,
	): Promise<WorkspaceStarterDefinition[]> => {
		const response = await instance.get<
			ApiResponse<WorkspaceStarterDefinition[]>
		>(`${WORKSPACE_API}/starters`, { signal });

		return response.data.data;
	},

	create: async (input: CreateWorkspaceInput): Promise<Workspace> => {
		const response = await instance.post<ApiResponse<Workspace>>(
			WORKSPACE_API,
			input,
		);

		return response.data.data;
	},

	select: async (workspaceId: string): Promise<{ workspaceId: string }> => {
		const response = await instance.patch<
			ApiResponse<{ workspaceId: string }>
		>(`${WORKSPACE_API}/${workspaceId}/select`);

		return response.data.data;
	},

	update: async (
		workspaceId: string,
		input: { name?: string; icon?: string | null },
	): Promise<Workspace> => {
		const response = await instance.patch<ApiResponse<Workspace>>(
			`${WORKSPACE_API}/${workspaceId}`,
			input,
		);

		return response.data.data;
	},

	moveToTrash: async (workspaceId: string): Promise<void> => {
		await instance.delete(`${WORKSPACE_API}/${workspaceId}`);
	},

	getTrash: async (signal?: AbortSignal): Promise<DeletedWorkspace[]> => {
		const response = await instance.get<ApiResponse<DeletedWorkspace[]>>(
			`${WORKSPACE_API}/trash`,
			{ signal },
		);

		return response.data.data;
	},

	restore: async (workspaceId: string): Promise<void> => {
		await instance.patch(`${WORKSPACE_API}/${workspaceId}/restore`);
	},

	removeFromTrash: async (workspaceId: string): Promise<void> => {
		await instance.delete(`${WORKSPACE_API}/trash/${workspaceId}`);
	},

	deletePermanently: async (workspaceId: string): Promise<void> => {
		await instance.delete(`${WORKSPACE_API}/${workspaceId}/permanent`);
	},
};
