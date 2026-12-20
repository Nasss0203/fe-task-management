import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	usePermanentlyDeleteWorkspace,
	useRemoveWorkspaceFromTrash,
	useRestoreWorkspace,
} from "@/entities/workspace/model/workspace.mutations";
import { useDeletedWorkspaces } from "@/entities/workspace/model/workspace.queries";
import type {
	DeletedWorkspace,
	Workspace,
} from "@/entities/workspace/model/workspace.types";
import {
	getApiErrorMessage,
	getTranslatedApiErrorMessage,
} from "@/shared/lib/api-error-message";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

import { SettingsGroup, SettingsRow, formatSettingsDate } from "./settings-layout";

const DEFAULT_WORKSPACE_ICON = "🏠";

export default function DeletedWorkspacesGroup() {
	const t = useTranslations("settings.workspace");
	const tCommon = useTranslations("common");
	const tErrors = useTranslations("errors");
	const locale = useLocale();
	const { data: workspaces = [] } = useDeletedWorkspaces();
	const restoreMutation = useRestoreWorkspace();
	const removeMutation = useRemoveWorkspaceFromTrash();
	const purgeMutation = usePermanentlyDeleteWorkspace();
	const [pendingRemoval, setPendingRemoval] = useState<Workspace | null>(null);
	const [pendingPurge, setPendingPurge] = useState<DeletedWorkspace | null>(
		null,
	);
	const [confirmName, setConfirmName] = useState("");

	if (workspaces.length === 0) {
		return null;
	}

	const restore = (workspace: Workspace) => {
		restoreMutation.mutate(workspace.id, {
			onSuccess: () => toast.success(t("restored", { name: workspace.name })),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("restoreFailed"))),
		});
	};

	const remove = () => {
		if (!pendingRemoval) {
			return;
		}

		const workspace = pendingRemoval;
		removeMutation.mutate(workspace.id, {
			onSuccess: () => {
				setPendingRemoval(null);
				toast.success(t("removed", { name: workspace.name }));
			},
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("removeFailed"))),
		});
	};

	const openPurge = (workspace: DeletedWorkspace) => {
		setConfirmName("");
		setPendingPurge(workspace);
	};

	const purge = () => {
		if (!pendingPurge || confirmName !== pendingPurge.name) {
			return;
		}

		const workspace = pendingPurge;
		purgeMutation.mutate(workspace.id, {
			onSuccess: () => {
				setPendingPurge(null);
				toast.success(t("purged", { name: workspace.name }));
			},
			onError: (error) =>
				toast.error(
					getTranslatedApiErrorMessage(error, tErrors, t("purgeFailed")),
				),
		});
	};

	const isBusy =
		restoreMutation.isPending ||
		removeMutation.isPending ||
		purgeMutation.isPending;

	return (
		<SettingsGroup title={t("deletedWorkspaces")} className='mt-8'>
			{workspaces.map((workspace) => (
				<SettingsRow
					key={workspace.id}
					label={
						<span className='flex items-center gap-2'>
							<span aria-hidden>{workspace.icon || DEFAULT_WORKSPACE_ICON}</span>
							<span className='truncate'>{workspace.name}</span>
						</span>
					}
					description={
						workspace.deletedAt
							? t("deletedOn", {
									date: formatSettingsDate(workspace.deletedAt, locale),
								})
							: undefined
					}
				>
					<div className='flex gap-2'>
						<Button
							variant='outline'
							size='sm'
							disabled={isBusy}
							onClick={() => restore(workspace)}
						>
							{t("restore")}
						</Button>
						<Button
							variant='ghost'
							size='sm'
							disabled={isBusy}
							onClick={() => setPendingRemoval(workspace)}
						>
							{t("removeFromTrash")}
						</Button>
						{workspace.role === "OWNER" && (
							<Button
								variant='destructive'
								size='sm'
								disabled={isBusy}
								onClick={() => openPurge(workspace)}
							>
								{t("purge")}
							</Button>
						)}
					</div>
				</SettingsRow>
			))}

			<AlertDialog
				open={pendingRemoval !== null}
				onOpenChange={(open) => {
					if (!open && !removeMutation.isPending) setPendingRemoval(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("removeTitle", { name: pendingRemoval?.name ?? "" })}
						</AlertDialogTitle>
						<AlertDialogDescription>{t("removeDescription")}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={removeMutation.isPending}>
							{tCommon("cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={removeMutation.isPending}
							onClick={(event) => {
								event.preventDefault();
								remove();
							}}
						>
							{t("removeFromTrash")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog
				open={pendingPurge !== null}
				onOpenChange={(open) => {
					if (!open && !purgeMutation.isPending) setPendingPurge(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("purgeTitle", { name: pendingPurge?.name ?? "" })}
						</AlertDialogTitle>
						<AlertDialogDescription>{t("purgeDescription")}</AlertDialogDescription>
					</AlertDialogHeader>
					<label className='flex flex-col gap-2 text-sm'>
						{t("purgeConfirmLabel", { name: pendingPurge?.name ?? "" })}
						<Input
							value={confirmName}
							autoComplete='off'
							disabled={purgeMutation.isPending}
							onChange={(event) => setConfirmName(event.target.value)}
						/>
					</label>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={purgeMutation.isPending}>
							{tCommon("cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={
								purgeMutation.isPending || confirmName !== pendingPurge?.name
							}
							onClick={(event) => {
								event.preventDefault();
								purge();
							}}
						>
							{t("purge")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</SettingsGroup>
	);
}
