export type NotificationSenderType = "SYSTEM" | "USER";

export type NotificationSourceType =
	| "system"
	| "account"
	| "workspace"
	| "teamspace"
	| "page"
	| "page_block"
	| "comment";

export type NotificationType =
	| "system.announcement"
	| "system.maintenance"
	| "account.security"
	| "account.password_changed"
	| "account.email_verified"
	| "workspace.invite"
	| "workspace.invite_accepted"
	| "workspace.member_joined"
	| "workspace.member_removed"
	| "workspace.limit_request_approved"
	| "workspace.limit_request_rejected"
	| "workspace.limit_grant_revoked"
	| "workspace.export_ready"
	| "workspace.export_failed"
	| "teamspace.invitation_received"
	| "teamspace.ownership_transferred"
	| "page.access.requested"
	| "page.access.approved"
	| "page.access.rejected"
	| "page.edit.requested"
	| "page.edit.approved"
	| "page.edit.rejected"
	| "page.share.added"
	| "page.share.removed"
	| "comment.mentioned"
	| "page.mentioned"
	| "comment.replied";

export interface Notification {
	id: string;
	receiverId: string;

	senderType: NotificationSenderType;
	actorId: string | null;

	sourceType: NotificationSourceType;
	sourceId: string | null;

	workspaceId: string | null;

	type: NotificationType;

	title: string;
	message: string | null;
	actionUrl: string | null;

	metadata: Record<string, unknown> | null;

	readAt: string | null;
	archivedAt: string | null;

	createdAt: string;
	updatedAt: string;
}

export interface NotificationUnreadCount {
	count: number;
}

export interface NotificationFilters {
	unreadOnly?: boolean;
	sourceType?: NotificationSourceType;
	type?: NotificationType;
	workspaceId?: string;
	limit?: number;
}
