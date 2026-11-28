import { Download, Loader2 } from "lucide-react";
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

const STATUS_STYLES: Record<
	WorkspaceExportStatus,
	{ label: string; className: string }
> = {
	QUEUED: { label: "Queued", className: "bg-muted text-muted-foreground" },
	RUNNING: {
		label: "Preparing",
		className: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
	},
	SUCCEEDED: {
		label: "Ready",
		className:
			"bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
	},
	FAILED: {
		label: "Failed",
		className: "bg-destructive/10 text-destructive",
	},
	EXPIRED: { label: "Expired", className: "bg-muted text-muted-foreground" },
};

const plural = (count: number, word: string) =>
	`${count} ${word}${count === 1 ? "" : "s"}`;

function formatExportTime(value: string) {
	return new Date(value).toLocaleString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function describeExport(record: WorkspaceExport, now: number) {
	if (record.status === "FAILED")
		return record.errorMessage ?? "Export failed.";
	if (isWorkspaceExportActive(record))
		return "Collecting pages, databases and files…";
	if (record.status === "EXPIRED")
		return "The file was deleted after 7 days.";

	const parts = [
		plural(record.pageCount, "page"),
		plural(record.databaseCount, "database"),
		plural(record.attachmentCount, "file"),
	];
	if (record.fileSize !== null) parts.push(formatBytes(record.fileSize));
	if (record.skippedCount > 0)
		parts.push(`${plural(record.skippedCount, "file")} skipped`);
	if (record.expiresAt && new Date(record.expiresAt).getTime() > now) {
		parts.push(`available until ${formatSettingsDate(record.expiresAt)}`);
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
	const exportsQuery = useWorkspaceExports(workspaceId);
	const requestExport = useRequestWorkspaceExport(workspaceId);
	const downloadUrl = useWorkspaceExportDownloadUrl(workspaceId);

	const exports = exportsQuery.data ?? [];
	const hasActiveExport = exports.some(isWorkspaceExportActive);
	const now = exportsQuery.dataUpdatedAt;

	const startExport = () => {
		requestExport.mutate(undefined, {
			onSuccess: () =>
				toast.success(
					"Export started. We'll notify you when it's ready.",
				),
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, "Could not start the export."),
				),
		});
	};

	const download = (exportId: string) => {
		downloadUrl.mutate(exportId, {
			onSuccess: ({ url }) => window.location.assign(url),
			onError: (error) => {
				toast.error(
					getApiErrorMessage(error, "Could not download the export."),
				);
				void exportsQuery.refetch();
			},
		});
	};

	return (
		<SettingsGroup title='Export'>
			<SettingsRow
				label='Export workspace'
				description='A zip with the pages you can view as Markdown, every database as CSV, and attached files. The file is kept for 7 days.'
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
					{hasActiveExport ? "Exporting..." : "Export"}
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
					Could not load your exports.
					<Button
						variant='outline'
						size='sm'
						onClick={() => void exportsQuery.refetch()}
					>
						Retry
					</Button>
				</div>
			) : (
				exports.length > 0 && (
					<div>
						<ul aria-label='Recent exports' className='divide-y'>
							{exports.map((record) => {
								const status = STATUS_STYLES[record.status];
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
													)}
												</span>
												<span
													className={cn(
														"whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium",
														status.className,
													)}
												>
													{status.label}
												</span>
											</div>
											<p className='mt-0.5 text-[12.5px] leading-[19px] text-muted-foreground'>
												{describeExport(record, now)}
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
												aria-label={`Download export from ${formatExportTime(record.createdAt)}`}
											>
												{downloading ? (
													<Loader2 className='size-3.5 animate-spin' />
												) : (
													<Download className='size-3.5' />
												)}
												Download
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
