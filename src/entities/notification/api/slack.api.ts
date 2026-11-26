import { ApiResponse } from "@/shared/api";
import instance from "@/shared/api/api-client";

import type { SlackConnectionStatus, SlackDeliveriesPage } from "../model/slack.types";

const SLACK_API = "/integrations/slack";
export const SLACK_DELIVERIES_PAGE_SIZE = 20;

export const slackApi = {
	getStatus: async (): Promise<SlackConnectionStatus> => {
		const response = await instance.get<ApiResponse<SlackConnectionStatus>>(SLACK_API);

		return response.data.data;
	},

	getAuthorizeUrl: async (returnTo: string): Promise<string> => {
		const response = await instance.post<ApiResponse<{ url: string }>>(
			`${SLACK_API}/authorize-url`,
			{ returnTo },
		);

		return response.data.data.url;
	},

	getDeliveries: async (cursor?: string): Promise<SlackDeliveriesPage> => {
		const response = await instance.get<ApiResponse<SlackDeliveriesPage>>(
			`${SLACK_API}/deliveries`,
			{ params: { cursor, limit: SLACK_DELIVERIES_PAGE_SIZE } },
		);

		return response.data.data;
	},

	disconnect: async (): Promise<void> => {
		await instance.delete(SLACK_API);
	},
};
