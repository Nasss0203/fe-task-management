import { formatDistanceToNow } from "date-fns";
import { History, LogIn, Unlink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useConnectSlack, useDisconnectSlack } from "@/entities/notification/model/slack.mutations";
import { useSlackStatus } from "@/entities/notification/model/slack.queries";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";

import { SettingsGroup, SettingsHeader, SettingsRow } from "./settings-layout";
import { SlackDeliveryLogDialog } from "./SlackDeliveryLogDialog";

const ConnectionsSection = () => {
	const { data: status, isLoading } = useSlackStatus();
	const connectSlack = useConnectSlack();
	const disconnectSlack = useDisconnectSlack();
	const [logOpen, setLogOpen] = useState(false);

	const busy = isLoading || connectSlack.isPending || disconnectSlack.isPending;
	const revoked = status?.connectionError === "ACCESS_REVOKED";
	const needsMoreScopes = Boolean(status?.connected && !revoked && status.missingScopes.length > 0);

	const connect = () =>
		connectSlack.mutate(`${window.location.pathname}${window.location.search}`, {
			onSuccess: (url) => window.location.assign(url),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, "Couldn't open Slack sign-in")),
		});

	const disconnect = () =>
		disconnectSlack.mutate(undefined, {
			onSuccess: () => toast.success("Slack disconnected"),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, "Couldn't disconnect Slack")),
		});

	const description = !status?.connected
		? "Get your Taskmanly notifications as direct messages in Slack."
		: revoked
			? "Slack access was revoked. Reconnect to keep receiving messages."
			: `Sending notifications to ${status.slackTeamName ?? "Slack"}.`;

	const lastFailedAt = status?.lastDeliveryFailedAt ? new Date(status.lastDeliveryFailedAt) : null;
	const lastDeliveredAt = status?.lastDeliveredAt ? new Date(status.lastDeliveredAt) : null;
	const lastDeliveryFailed =
		lastFailedAt !== null && (lastDeliveredAt === null || lastFailedAt > lastDeliveredAt);

	const deliveryNote =
		!status?.connected || revoked
			? null
			: lastDeliveryFailed
				? status.lastDeliveryError === "RATE_LIMITED"
					? "Couldn't deliver the last message: Slack is limiting requests."
					: "Couldn't deliver the last message."
				: lastDeliveredAt
					? `Last message sent ${formatDistanceToNow(lastDeliveredAt, { addSuffix: true })}.`
					: null;

	const notes = [
		description,
		deliveryNote,
		needsMoreScopes ? "Reconnect to enable search and link previews." : null,
	].filter(Boolean);

	return (
		<div>
			<SettingsHeader
				title='Connections'
				description='Connect other apps to your Taskmanly account.'
			/>

			<SettingsGroup title='Notifications'>
				<SettingsRow label='Slack' description={notes.join(" ")}>
					<div className='flex gap-2'>
						{(!status?.connected || revoked || needsMoreScopes) && (
							<Button variant='outline' disabled={busy} onClick={connect}>
								<LogIn className='size-3.5' />
								{status?.connected ? "Reconnect" : "Connect"}
							</Button>
						)}
						{status?.connected && (
							<Button variant='outline' onClick={() => setLogOpen(true)}>
								<History className='size-3.5' />
								View delivery log
							</Button>
						)}
						{status?.connected && (
							<Button variant='outline' disabled={busy} onClick={disconnect}>
								<Unlink className='size-3.5' />
								Disconnect
							</Button>
						)}
					</div>
				</SettingsRow>
			</SettingsGroup>

			{status?.connected && (
				<SlackDeliveryLogDialog open={logOpen} onOpenChange={setLogOpen} />
			)}
		</div>
	);
};

export default ConnectionsSection;
