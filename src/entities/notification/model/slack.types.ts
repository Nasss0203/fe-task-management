export type SlackConnectionError = "ACCESS_REVOKED";

export type SlackDeliveryError = "RATE_LIMITED" | "DELIVERY_FAILED";

export type SlackDeliveryStatus = "SENT" | "FAILED";

export interface SlackDelivery {
	id: string;
	notificationType: string;
	title: string;
	status: SlackDeliveryStatus;
	error: SlackDeliveryError | SlackConnectionError | null;
	attempts: number;
	createdAt: string;
	updatedAt: string;
}

export interface SlackDeliveriesPage {
	items: SlackDelivery[];
	nextCursor: string | null;
}

export interface SlackConnectionStatus {
	connected: boolean;
	slackTeamName: string | null;
	connectionError: SlackConnectionError | null;
	lastDeliveredAt: string | null;
	lastDeliveryFailedAt: string | null;
	lastDeliveryError: SlackDeliveryError | null;
	missingScopes: string[];
}
