"use client";

import { useLocale, useTranslations } from "next-intl";
import {
	CalendarDays,
	Clock,
	LogIn,
	RefreshCw,
	Trash2,
	Unlink,
	UserRoundCheck,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

import {
	useConnectGoogleCalendar,
	useDeleteGoogleCalendarSync,
	useDisconnectGoogleCalendar,
	useRunGoogleCalendarSync,
	useUpsertGoogleCalendarSync,
} from "@/entities/database/model/database.mutations";
import { useGoogleCalendarSync } from "@/entities/database/model/database.queries";
import type {
	DatabaseProperty,
	GoogleCalendarSyncError,
} from "@/entities/database/model/database.types";
import googleCalendarIcon from "@/shared/assets/google-calendar.svg";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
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

import { MenuItem, MenuSectionLabel } from "./menu-item";

interface DatabaseGoogleCalendarSyncSectionProps {
	databaseId: string;
	dateProperties: DatabaseProperty[];
	hasPersonProperty: boolean;
	enabled: boolean;
}

export function DatabaseGoogleCalendarSyncSection({
	databaseId,
	dateProperties,
	hasPersonProperty,
	enabled,
}: DatabaseGoogleCalendarSyncSectionProps) {
	const t = useTranslations("db.google");
	const locale = useLocale();
	const { data: status, isLoading } = useGoogleCalendarSync(databaseId, enabled);
	const connectMutation = useConnectGoogleCalendar();
	const disconnectMutation = useDisconnectGoogleCalendar();
	const upsertMutation = useUpsertGoogleCalendarSync(databaseId);
	const deleteMutation = useDeleteGoogleCalendarSync(databaseId);
	const runMutation = useRunGoogleCalendarSync(databaseId);
	const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);

	const busy =
		connectMutation.isPending ||
		disconnectMutation.isPending ||
		upsertMutation.isPending ||
		deleteMutation.isPending ||
		runMutation.isPending;
	const needsConnect = !status?.connected || Boolean(status.connectionError);
	const sync = status?.sync ?? null;
	const syncError = status?.connectionError ?? sync?.lastError ?? null;

	const connect = () =>
		connectMutation.mutate(
			`${window.location.pathname}${window.location.search}`,
			{
				onSuccess: (url) => window.location.assign(url),
				onError: (error) =>
					toast.error(getApiErrorMessage(error, t("signInFailed"))),
			},
		);

	const startSync = (datePropertyId: string) =>
		upsertMutation.mutate(
			{ datePropertyId },
			{
				onSuccess: () => toast.success(t("started")),
				onError: (error) =>
					toast.error(getApiErrorMessage(error, t("syncFailed"))),
			},
		);

	const toggleAssignedToMeOnly = () => {
		if (!sync) return;
		upsertMutation.mutate(
			{
				datePropertyId: sync.datePropertyId,
				assignedToMeOnly: !sync.assignedToMeOnly,
			},
			{
				onSuccess: () =>
					toast.success(
						sync.assignedToMeOnly
							? t("everyRow")
							: t("mineOnly"),
					),
				onError: (error) =>
					toast.error(getApiErrorMessage(error, t("changeFailed"))),
			},
		);
	};

	const syncNow = () =>
		runMutation.mutate(undefined, {
			onSuccess: () => toast.success(t("syncStarted")),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("startFailed"))),
		});

	const stopSync = () =>
		deleteMutation.mutate(undefined, {
			onSuccess: () => toast.success(t("turnedOff")),
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("turnOffFailed"))),
		});

	const disconnect = () =>
		disconnectMutation.mutate(undefined, {
			onSuccess: () => {
				setConfirmDisconnectOpen(false);
				toast.success(t("disconnected"));
			},
			onError: (error) =>
				toast.error(getApiErrorMessage(error, t("disconnectFailed"))),
		});

	return (
		<div className='space-y-1'>
			<div className='flex items-center justify-between px-2 pb-0.5 pt-0.5'>
				<MenuSectionLabel>
					<span className='flex items-center gap-1.5'>
						<Image src={googleCalendarIcon} alt='' width={14} height={14} />
						{t("title")}
					</span>
				</MenuSectionLabel>
				<span className='rounded border border-border/70 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground'>
					{t("twoWay")}
				</span>
			</div>

			{status?.googleEmail && (
				<div className='mx-1.5 mb-1 flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5'>
					<div className='flex min-w-0 items-center gap-2'>
						<span className='size-1.5 shrink-0 rounded-full bg-emerald-500' />
						<p className='truncate text-xs font-medium text-foreground'>
							{status.googleEmail}
						</p>
					</div>
					<span className='shrink-0 text-[10px] font-medium text-muted-foreground'>
						{t("connected")}
					</span>
				</div>
			)}

			{syncError && (
				<p
					role='alert'
					className='mx-1.5 my-1 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs leading-relaxed text-destructive'
				>
					{t(`errors.${syncError}`)}
				</p>
			)}

			{needsConnect ? (
				<MenuItem icon={LogIn} disabled={busy || isLoading} onClick={connect}>
					{status?.connected ? t("reconnect") : t("connect")}
				</MenuItem>
			) : (
				<>
					<div className='space-y-0.5'>
						{dateProperties.map((property) => {
							const isSyncing = sync?.datePropertyId === property.id;
							return (
								<MenuItem
									key={property.id}
									icon={CalendarDays}
									active={isSyncing}
									hint={
										isSyncing ? (
											<span className='inline-flex items-center gap-1.5 rounded-full border border-[#5e6ad2]/30 bg-[#5e6ad2]/15 px-2 py-0.5 text-[11px] font-medium text-[#5e6ad2] dark:text-indigo-300'>
												<span className='size-1.5 rounded-full bg-[#5e6ad2] dark:bg-indigo-400' />
												{t("syncing")}
											</span>
										) : undefined
									}
									disabled={busy}
									onClick={() => startSync(property.id)}
								>
									{property.name}
								</MenuItem>
							);
						})}
					</div>

					{sync && (
						<div className='mt-1.5 rounded-lg border border-border/70 bg-muted/25 p-1.5 space-y-1'>
							<div className='flex items-center gap-1.5 rounded-md bg-background/70 px-2 py-1 text-[11px] text-muted-foreground border border-border/50'>
								<Clock className='size-3 shrink-0 text-muted-foreground' />
								<p className='truncate'>
									{sync.lastSyncedAt
										? t("lastSynced", {
												time: new Date(sync.lastSyncedAt).toLocaleString(
													locale === "vi" ? "vi-VN" : undefined,
												),
											})
										: t("waiting")}
								</p>
							</div>

							<div className='space-y-0.5 pt-0.5'>
								{(hasPersonProperty || sync.assignedToMeOnly) && (
									<MenuItem
										icon={UserRoundCheck}
										role='menuitemcheckbox'
										aria-checked={sync.assignedToMeOnly}
										hint={
											<span
												className={
													sync.assignedToMeOnly
														? "inline-flex items-center rounded-full bg-[#5e6ad2] px-2 py-0.5 text-[10px] font-semibold text-white"
														: "inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
												}
											>
												{sync.assignedToMeOnly ? t("on") : t("off")}
											</span>
										}
										disabled={busy}
										onClick={toggleAssignedToMeOnly}
									>
										{t("onlyMine")}
									</MenuItem>
								)}
								<MenuItem icon={RefreshCw} disabled={busy} onClick={syncNow}>
									{t("syncNow")}
								</MenuItem>
								<MenuItem icon={Trash2} destructive disabled={busy} onClick={stopSync}>
									{t("turnOff")}
								</MenuItem>
							</div>
						</div>
					)}
				</>
			)}

			{status?.connected && (
				<div className='pt-0.5'>
					<MenuItem
						icon={Unlink}
						destructive
						disabled={busy}
						onClick={() => setConfirmDisconnectOpen(true)}
					>
						{t("disconnectGoogle")}
					</MenuItem>
				</div>
			)}

			<AlertDialog
				open={confirmDisconnectOpen}
				onOpenChange={(open) => {
					if (!disconnectMutation.isPending) setConfirmDisconnectOpen(open);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("disconnectTitle")}</AlertDialogTitle>
						<AlertDialogDescription>
							{t("disconnectDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel disabled={disconnectMutation.isPending}>
							{t("cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={disconnectMutation.isPending}
							onClick={(event) => {
								event.preventDefault();
								disconnect();
							}}
						>
							{disconnectMutation.isPending ? t("disconnecting") : t("disconnect")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
