import { Download, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import {
	isWorkspaceExportActive,
	useRequestWorkspaceExport,
	useWorkspaceExportDownloadUrl,
	useWorkspaceExports,
} from "@/entities/workspace-export/model/workspace-export.queries";
import type {
	WorkspaceExport,
	WorkspaceExportStatus,
} from "@/entities/workspace-export/model/workspace-export.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import {
	SettingsGroup,
	SettingsRow,
	formatBytes,
	formatSettingsDate,
} from "./settings-layout";

const STATUS_STYLES: Record<WorkspaceExportStatus, string> = {
	QUEUED: "bg-muted text-muted-foreground",
	RUNNING: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
	SUCCEEDED:
		"bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
	FAILED: "bg-destructive/10 text-destructive",
	EXPIRED: "bg-muted text-muted-foreground",
};

type ExportTranslator = ReturnType<typeof useTranslations<"settings.export">>;

function formatExportTime(value: string, locale: string) {
	return new Date(value).toLocaleString(locale === "vi" ? "vi-VN" : "en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function describeExport(
	record: WorkspaceExport,
	now: number,
	t: ExportTranslator,
	locale: string,
) {
	if (record.status === "FAILED")
		return record.errorMessage ?? t("failed");
	if (isWorkspaceExportActive(record))
		return t("collecting");
	if (record.status === "EXPIRED")
		return t("expired");

	const parts = [
		t("pages", { count: record.pageCount }),
		t("databases", { count: record.databaseCount }),
		t("files", { count: record.attachmentCount }),
	];
	if (record.fileSize !== null) parts.push(formatBytes(record.fileSize));
	if (record.skippedCount > 0)
		parts.push(t("skipped", { count: record.skippedCount }));
	if (record.expiresAt && new Date(record.expiresAt).getTime() > now) {
		parts.push(
			t("availableUntil", {
				date: formatSettingsDate(record.expiresAt, locale),
			}),
		);
	}
	return parts.join(" · ");
}

const isDownloadable = (record: WorkspaceExport, now: number) =>
	record.status === "SUCCEEDED" &&
	record.expiresAt !== null &&
	new Date(record.expiresAt).getTime() > now;

interface WorkspaceExportGroupProps {
	workspaceId: string;
}

const WorkspaceExportGroup = ({ workspaceId }: WorkspaceExportGroupProps) => {
	const t = useTranslations("settings.export");
	const tSettings = useTranslations("settings.common");
	const locale = useLocale();
	const exportsQuery = useWorkspaceExports(workspaceId);
	const requestExport = useRequestWorkspaceExport(workspaceId);
	const downloadUrl = useWorkspaceExportDownloadUrl(workspaceId);

	const exports = exportsQuery.data ?? [];
	const hasActiveExport = exports.some(isWorkspaceExportActive);
	const now = exportsQuery.dataUpdatedAt;

	const startExport = () => {
		requestExport.mutate(undefined, {
			onSuccess: () =>
				toast.success(t("started")),
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("startFailed")),
				),
		});
	};

	const download = (exportId: string) => {
		downloadUrl.mutate(exportId, {
			onSuccess: ({ url }) => window.location.assign(url),
			onError: (error) => {
				toast.error(
					getApiErrorMessage(error, t("downloadFailed")),
				);
				void exportsQuery.refetch();
			},
		});
	};

	return (
		<SettingsGroup title={t("title")}>
			<SettingsRow
				label={t("label")}
				description={t("description")}
			>
				<Button
					variant='outline'
					onClick={startExport}
					disabled={
						hasActiveExport ||
						requestExport.isPending ||
						exportsQuery.isPending
					}
				>
					{hasActiveExport || requestExport.isPending ? (
						<Loader2 className='size-3.5 animate-spin' />
					) : (
						<Download className='size-3.5' />
					)}
					{hasActiveExport ? t("exporting") : t("export")}
				</Button>
			</SettingsRow>

			{exportsQuery.isPending ? (
				<div className='py-3.5'>
					<Skeleton className='h-12 w-full' />
				</div>
			) : exportsQuery.isError ? (
				<div
					role='alert'
					className='flex items-center justify-between gap-3 py-3.5 text-[13px] text-muted-foreground'
				>
					{t("loadFailed")}
					<Button
						variant='outline'
						size='sm'
						onClick={() => void exportsQuery.refetch()}
					>
						{tSettings("retry")}
					</Button>
				</div>
			) : (
				exports.length > 0 && (
					<div>
						<ul aria-label={t("recent")} className='divide-y'>
							{exports.map((record) => {
								const canDownload = isDownloadable(record, now);
								const downloading =
									downloadUrl.isPending &&
									downloadUrl.variables === record.id;
								return (
									<li
										key={record.id}
										className='flex items-center justify-between gap-4 py-3'
									>
										<div className='min-w-0'>
											<div className='flex items-center gap-2 text-[13px]'>
												<span>
													{formatExportTime(
														record.createdAt,
														locale,
													)}
												</span>
												<span
													className={cn(
														"whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium",
														STATUS_STYLES[record.status],
													)}
												>
													{t(`statuses.${record.status}`)}
												</span>
											</div>
											<p className='mt-0.5 text-[12.5px] leading-[19px] text-muted-foreground'>
												{describeExport(record, now, t, locale)}
											</p>
										</div>
										{canDownload && (
											<Button
												size='sm'
												variant='outline'
												disabled={downloadUrl.isPending}
												onClick={() =>
													download(record.id)
												}
												aria-label={t("downloadFrom", { time: formatExportTime(record.createdAt, locale) })}
											>
												{downloading ? (
													<Loader2 className='size-3.5 animate-spin' />
												) : (
													<Download className='size-3.5' />
												)}
												{t("download")}
											</Button>
										)}
									</li>
								);
							})}
						</ul>
					</div>
				)
			)}
		</SettingsGroup>
	);
};

export default WorkspaceExportGroup;
