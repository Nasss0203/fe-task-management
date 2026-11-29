"use client";

import { useTranslations } from "next-intl";
import {
	ChevronDownIcon,
	ChevronRightIcon,
	FileIcon,
	Loader2Icon,
} from "lucide-react";
import { type ReactNode, useState } from "react";

import { useAttachmentDownloadUrl } from "@/entities/page-block/model/attachment-url-source";

interface AttachedVideoProps {
	attachmentId: string;
	fallback: ReactNode;
}

export function AttachedVideo({ attachmentId, fallback }: AttachedVideoProps) {
	const { data, refetch } = useAttachmentDownloadUrl(attachmentId);

	if (!data) {
		return fallback;
	}

	return (
		<video
			src={data.downloadUrl}
			controls
			preload='metadata'
			onError={() => void refetch()}
			className='max-h-[520px] w-full rounded-md bg-black'
		/>
	);
}

export function AttachedAudio({ attachmentId, fallback }: AttachedVideoProps) {
	const { data, refetch } = useAttachmentDownloadUrl(attachmentId);

	if (!data) {
		return fallback;
	}

	return (
		<audio
			src={data.downloadUrl}
			controls
			preload='metadata'
			onError={() => void refetch()}
			className='w-full'
		/>
	);
}

interface AttachedFileCardProps {
	attachmentId: string;
	fileName: string;
	size: string;
	isPdf: boolean;
}

export function AttachedFileCard({
	attachmentId,
	fileName,
	size,
	isPdf,
}: AttachedFileCardProps) {
	const t = useTranslations("blocks");
	const { data, isError, fetchStatus } =
		useAttachmentDownloadUrl(attachmentId);
	const [previewOpen, setPreviewOpen] = useState(true);
	const canPreview = isPdf && (Boolean(data) || isError || fetchStatus !== "idle");

	return (
		<div
			className='w-full overflow-hidden rounded-md border'
			data-empty-placeholder={!attachmentId && !fileName ? "" : undefined}
		>
			<div className='flex min-h-14 items-center gap-3 p-3'>
				{canPreview ? (
					<button
						type='button'
						onClick={() => setPreviewOpen((open) => !open)}
						aria-label={previewOpen ? t("hidePreview") : t("showPreview")}
						aria-expanded={previewOpen}
						className='flex size-9 shrink-0 items-center justify-center rounded-md bg-muted transition-colors hover:bg-muted/70'
					>
						{previewOpen ? (
							<ChevronDownIcon className='size-4 text-muted-foreground' />
						) : (
							<ChevronRightIcon className='size-4 text-muted-foreground' />
						)}
					</button>
				) : (
					<div className='flex size-9 shrink-0 items-center justify-center rounded-md bg-muted'>
						<FileIcon className='size-4 text-muted-foreground' />
					</div>
				)}
				<div className='min-w-0 flex-1'>
					<p className='truncate text-sm font-medium'>
						{fileName || t("noFile")}
					</p>
					{size && (
						<p className='text-xs text-muted-foreground'>
							{isPdf ? "PDF · " : ""}
							{size}
						</p>
					)}
				</div>
				{data ? (
					<a
						href={data.downloadUrl}
						target='_blank'
						rel='noopener noreferrer'
						className='shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted'
					>
						{isPdf ? t("open") : t("download")}
					</a>
				) : null}
			</div>
			{canPreview && previewOpen ? (
				<div className='h-[75vh] min-h-[480px] max-h-[1000px] border-t bg-muted/30'>
					{data ? (
						<iframe
							src={`${data.downloadUrl}#view=FitH`}
							title={fileName}
							loading='lazy'
							className='size-full'
						/>
					) : isError ? (
						<div className='flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground'>
							{t("previewFailed")}
						</div>
					) : (
						<div className='flex h-full items-center justify-center'>
							<Loader2Icon className='size-5 animate-spin text-muted-foreground' />
						</div>
					)}
				</div>
			) : null}
		</div>
	);
}
