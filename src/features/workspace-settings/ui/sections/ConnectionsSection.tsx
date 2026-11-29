import { formatDistanceToNow } from "date-fns";
import { History, LogIn, Unlink } from "lucide-react";
import { vi } from "date-fns/locale/vi";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { useConnectSlack, useDisconnectSlack } from "@/entities/notification/model/slack.mutations";
import { useSlackStatus } from "@/entities/notification/model/slack.queries";
import slackIcon from "@/shared/assets/slack.svg";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";

import { SettingsGroup, SettingsHeader, SettingsRow } from "./settings-layout";
import { SlackDeliveryLogDialog } from "./SlackDeliveryLogDialog";

const ConnectionsSection = () => {
	const t = useTranslations("settings.connections");
	const locale = useLocale();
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
				toast.error(getApiErrorMessage(error, t("openSignInFailed"))),
		});

	const disconnect = () =>
		disconnectSlack.mutate(undefined, {
			onSuccess: () => toast.success(t("disconnected")),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("disconnectFailed"))),
		});

	const description = !status?.connected
		? t("notConnected")
		: revoked
			? t("revoked")
			: t("sendingTo", { team: status.slackTeamName ?? "Slack" });

	const lastFailedAt = status?.lastDeliveryFailedAt ? new Date(status.lastDeliveryFailedAt) : null;
	const lastDeliveredAt = status?.lastDeliveredAt ? new Date(status.lastDeliveredAt) : null;
	const lastDeliveryFailed =
		lastFailedAt !== null && (lastDeliveredAt === null || lastFailedAt > lastDeliveredAt);

	const deliveryNote =
		!status?.connected || revoked
			? null
			: lastDeliveryFailed
				? status.lastDeliveryError === "RATE_LIMITED"
					? t("lastFailedRateLimited")
					: t("lastFailed")
				: lastDeliveredAt
					? t("lastSent", {
							time: formatDistanceToNow(lastDeliveredAt, {
								addSuffix: true,
								locale: locale === "vi" ? vi : undefined,
							}),
						})
					: null;

	const notes = [
		description,
		deliveryNote,
		needsMoreScopes ? t("needsScopes") : null,
	].filter(Boolean);

	return (
		<div>
			<SettingsHeader
				title={t("title")}
				description={t("description")}
			/>

			<SettingsGroup title={t("notifications")}>
				<SettingsRow
					label={
						<span className='flex items-center gap-2'>
							<Image src={slackIcon} alt='' width={16} height={16} />
							Slack
						</span>
					}
					description={notes.join(" ")}
				>
					<div className='flex gap-2'>
						{(!status?.connected || revoked || needsMoreScopes) && (
							<Button variant='outline' disabled={busy} onClick={connect}>
								<LogIn className='size-3.5' />
								{status?.connected ? t("reconnect") : t("connect")}
							</Button>
						)}
						{status?.connected && (
							<Button variant='outline' onClick={() => setLogOpen(true)}>
								<History className='size-3.5' />
								{t("viewLog")}
							</Button>
						)}
						{status?.connected && (
							<Button variant='outline' disabled={busy} onClick={disconnect}>
								<Unlink className='size-3.5' />
								{t("disconnect")}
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
