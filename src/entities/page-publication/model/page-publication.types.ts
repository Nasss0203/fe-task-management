export type PagePublicationStatus = {
	published: boolean;

	site_id?: string;

	page_id?: string;

	subdomain?: string;
	site_active?: boolean;

	path?: string;

	published_at?: string;

	unpublished_at?: string | null;
};

export type PublishSitePayload = {
	include_descendants: boolean;
};

export type PublicationSettingsPayload =
	| {
			include_descendants: boolean;
			allow_updates?: never;
	  }
	| {
			include_descendants?: never;
			allow_updates: boolean;
	  }
	| {
			include_descendants?: never;
			allow_updates?: never;
			seo_title?: string | null;
			seo_description?: string | null;
			search_indexing?: boolean;
			logo_attachment_id?: string | null;
			favicon_attachment_id?: string | null;
			accent_color?: string | null;
	  };

export type PublicationSeo = {
	title: string | null;
	description: string | null;
	indexing: boolean;
};

export type PublicationTheme = {
	logo_attachment_id: string | null;
	logo_url: string | null;
	favicon_attachment_id: string | null;
	favicon_url: string | null;
	accent_color: string | null;
};

export const SEO_TITLE_MAX_LENGTH = 70;
export const SEO_DESCRIPTION_MAX_LENGTH = 200;

export type PagePublicationType = "DIRECT" | "INHERITED";

export type PagePublication = {
	id: string;
	page_id: string;
	site_id: string;
	subdomain: string;
	parent_publication_id: string | null;
	path: string;
	publication_type: PagePublicationType;
	include_descendants: boolean;
	allow_updates: boolean;
	seo?: PublicationSeo;
	theme?: PublicationTheme;
	published: boolean;
	published_at: string | null;
	unpublished_at: string | null;
	visibility_override: "PUBLISHED" | "UNPUBLISHED" | null;
};

export type PublishSiteResponse = {
	site_id: string;

	page_id: string;

	subdomain: string;

	path: string;

	published_at: string;
};

export type UnpublishSiteResponse = {
	published: false;

	site_id: string;

	page_id: string;

	subdomain: string;

	path: string;

	unpublished_at: string | null;
};
