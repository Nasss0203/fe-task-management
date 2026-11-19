import type { ApiResponse } from "@/shared/api";
import publicApiClient from "@/shared/api/public-api-client";

import type {
	PublicSiteNavigation,
	PublicSitePage,
} from "../model/public-site.types";

const PUBLIC_SITE_API = "/public/sites";

export const publicSiteApi = {
	getPublicPage: async (
		subdomain: string,
		path: string,
		signal?: AbortSignal,
	): Promise<PublicSitePage> => {
		const response = await publicApiClient.get<ApiResponse<PublicSitePage>>(
			`${PUBLIC_SITE_API}/${encodeURIComponent(subdomain)}`,
			{
				params: {
					path,
				},
				signal,
			},
		);

		return response.data.data;
	},

	getPublicSiteNavigation: async (
		subdomain: string,
		signal?: AbortSignal,
	): Promise<PublicSiteNavigation> => {
		const response = await publicApiClient.get<ApiResponse<PublicSiteNavigation>>(
			`${PUBLIC_SITE_API}/${encodeURIComponent(subdomain)}/navigation`,
			{ signal },
		);

		return response.data.data;
	},

	createAttachmentDownloadUrl: async (
		subdomain: string,
		path: string,
		attachmentId: string,
	): Promise<{ downloadUrl: string; expiresIn: number }> => {
		const response = await publicApiClient.get<
			ApiResponse<{ downloadUrl: string; expiresIn: number }>
		>(
			`${PUBLIC_SITE_API}/${encodeURIComponent(subdomain)}/attachments/${encodeURIComponent(attachmentId)}/download-url`,
			{ params: { path } },
		);

		return response.data.data;
	},
};
