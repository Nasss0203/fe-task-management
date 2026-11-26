import type {
	DatabaseProperty,
	DatabaseViewProperty,
	DatabaseViewType,
	PropertyOption,
} from "@/entities/database/model/database.types";
import type { PageBlockType } from "@/entities/page-block/model/page-block.types";

/** Read-only database snapshot sent with a public DATABASE_VIEW block. */
export type PublicDatabase = {
	id: string;
	name: string;
	view: {
		id: string;
		name: string;
		type: DatabaseViewType;
		properties: Pick<
			DatabaseViewProperty,
			"propertyId" | "position" | "visible"
		>[];
	};
	properties: (Pick<
		DatabaseProperty,
		"id" | "name" | "type" | "isHideable" | "position"
	> & { options: Pick<PropertyOption, "id" | "name" | "color">[] })[];
	rows: {
		id: string;
		values: { propertyId: string; value: unknown }[];
	}[];
};

export type PublicPage = {
	id: string;

	title: string;

	slug: string | null;

	icon: string | null;

	cover_url: string | null;

	updated_at: string;
};

export type PublicPageBlock = {
	id: string;

	parent_block_id: string | null;

	type: PageBlockType;

	title: string | null;

	position_x: number | null;
	position_y: number | null;

	width: number | null;
	height: number | null;

	order_index: number;

	content: unknown;

	style_config: Record<string, unknown> | null;

	data_config: unknown;

	is_open: boolean;

	database?: PublicDatabase | null;
};

export type PublicPageCapabilities = {
	updates_enabled: boolean;
	authenticated: boolean;
	can_update: boolean;
};

export type PublicSitePage = {
	breadcrumbs: PublicBreadcrumb[];
	subdomain: string;

	path: string;

	page: PublicPage;

	blocks: PublicPageBlock[];

	seo: PublicSiteSeo;

	theme?: PublicSiteTheme;

	capabilities: PublicPageCapabilities;
};

export type PublicSiteTheme = {
	logo_url: string | null;
	favicon_url: string | null;
	accent_color: string | null;
};

export type PublicSiteSeo = {
	title: string | null;
	description: string | null;
	indexing: boolean;
};

export type PublicBreadcrumb = {
	page_id: string;
	title: string;
	path: string;
};

export type PublicNavigationPage = {
	page_id: string;
	title: string;
	icon: string | null;
	path: string;
	navigation_parent_id: string | null;
};

export type PublicSiteNavigation = {
	subdomain: string;
	pages: PublicNavigationPage[];
};

export type PublicNavigationNode = PublicNavigationPage & {
	children: PublicNavigationNode[];
};
