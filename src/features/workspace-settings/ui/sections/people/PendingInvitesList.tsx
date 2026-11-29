import { useTranslations } from "next-intl";
import type { PendingWorkspaceInvite } from "@/entities/workspace-invite/model/workspace-invite.types";
import { PendingInviteRow, type PendingInviteAction } from "./PendingInviteRow";
import { RowsSkeleton } from "./RowsSkeleton";

interface PendingInvitesListProps {
	invites: PendingWorkspaceInvite[];
	isLoading: boolean;
	isError: boolean;
	pendingActions: Record<string, PendingInviteAction | undefined>;
	actionErrors: Record<string, string | undefined>;
	onResend: (inviteId: string) => void;
	onRequestRevoke: (invite: PendingWorkspaceInvite) => void;
}

export function PendingInvitesList({ invites, isLoading, isError, pendingActions, actionErrors, onResend, onRequestRevoke }: PendingInvitesListProps) {
	const t = useTranslations("settings.people");
	if (isLoading) return <RowsSkeleton />;
	if (isError) return <p role='alert' className='py-8 text-sm text-destructive'>{t("pendingLoadFailed")}</p>;
	if (invites.length === 0) return <p className='py-8 text-sm text-muted-foreground'>{t("noPending")}</p>;

	return <div>{invites.map((invite) => <PendingInviteRow key={invite.id} invite={invite} pendingAction={pendingActions[invite.id]} errorMessage={actionErrors[invite.id]} onResend={onResend} onRequestRevoke={onRequestRevoke} />)}</div>;
}
