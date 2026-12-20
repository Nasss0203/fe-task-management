export type WorkspaceExportStatus =
	| "QUEUED"
	| "RUNNING"
	| "SUCCEEDED"
	| "FAILED"
	| "EXPIRED";

export interface WorkspaceExport {
	id: string;
	status: WorkspaceExportStatus;
	fileSize: number | null;
	pageCount: number;
	databaseCount: number;
	attachmentCount: number;
	skippedCount: number;
	errorMessage: string | null;
	createdAt: string;
	startedAt: string | null;
	finishedAt: string | null;
	expiresAt: string | null;
}

export interface WorkspaceExportDownloadUrl {
	url: string;
	expiresAt: string;
}
