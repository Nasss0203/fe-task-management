export interface Page {
	id: string;

	workspace_id: string;

	teamspace_id: string | null;

	parent_page_id: string | null;

	public_subdomain: string | null;

	title: string;

	slug: string | null;

	icon: string | null;

	cover_url: string | null;

	is_template: boolean;

	canEdit: boolean;

	canLock?: boolean;

	isLocked?: boolean;

	lockedAt?: string | null;

	lockedBy?: string | null;

	created_by: string;

	createdAt: string;

	updatedAt: string;

	deletedAt: string | null;

	deletedBy: string | null;
}

export interface WorkspaceDatabase {
	id: string;

	pageId: string;

	name: string;

	/** Set only for databases in Trash. */
	deletedAt: string | null;
}

export interface CreatePageInput {
	workspace_id: string;

	teamspace_id?: string | null;

	parent_page_id?: string | null;

	title: string;
}

export interface UpdatePageInput {
	title?: string;
	slug?: string | null;
	icon?: string | null;
	cover_url?: string | null;
}

export type PagePreset =
	| "empty"
	| "getting-started"
	| "todo-list"
	| "journal"
	| "meeting-notes"
	| "project-overview"
	| "tasks"
	| "team-home"
	| "onboarding";

export interface PagePresetOption {
	key: PagePreset;
	title: string;
	icon: string;
}

export interface PageMentionTitle {
	pageId: string;
	title: string;
	icon: string | null;
}

export type PageMentionTitles = Record<string, PageMentionTitle | null>;

export interface DatabaseMentionTitle {
	databaseId: string;
	name: string;
	pageId: string;
}

export type DatabaseMentionTitles = Record<string, DatabaseMentionTitle | null>;

export interface PageSearchResult {
	pageId: string;
	title: string;
	icon: string | null;
	teamspaceId: string | null;
	parentPageId: string | null;
	updatedAt: string;
	matchedIn: "title" | "content" | null;
	snippet: string | null;
}

export interface PageSearchFilters {
	createdBy?: string;
	teamspaceId?: string;
	editedWithin?: "1d" | "7d" | "30d";
}

export interface MovePageInput {
	parent_page_id: string | null;
	teamspace_id: string | null;
}

export interface ImportMarkdownPageResult {
	pageId: string;
	title: string;
	blockCount: number;
	warnings: { line: number; message: string }[];
}

export type RecentPageVisit = Page & {
	visitedAt: string;
};
