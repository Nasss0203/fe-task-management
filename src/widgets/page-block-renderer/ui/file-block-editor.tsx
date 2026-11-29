"use client";

import { useTranslations } from "next-intl";
import {
	ChevronDownIcon,
	ChevronRightIcon,
	DownloadIcon,
	FileIcon,
	Loader2Icon,
	UploadIcon,
} from "lucide-react";
import { ChangeEvent, useEffect, useRef, useState } from "react";

import {
	useCreateAttachmentDownloadUrl,
	useUploadAttachment,
} from "@/entities/attachment/model/page.mutations";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { usePage } from "@/entities/page/model/page.queries";
import {
	isPlanLimitError,
	useFileSizeLimitGuard,
	usePlanLimitNotifier,
} from "@/features/workspace-billing";
import { UploadProgressBar, useUploadButtonLabel } from "./upload-progress";

interface FileBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type FileContent = Record<string, unknown> & {
	attachmentId: string;
	fileName: string;
	mimeType: string;
	size: number;
};

function getFileContent(block: PageBlockNode): FileContent {
	const content = block.content;

	if (content && typeof content === "object" && !Array.isArray(content)) {
		return {
			attachmentId:
				"attachmentId" in content &&
				typeof content.attachmentId === "string"
					? content.attachmentId
					: "",

			fileName:
				"fileName" in content && typeof content.fileName === "string"
					? content.fileName
					: "",

			mimeType:
				"mimeType" in content && typeof content.mimeType === "string"
					? content.mimeType
					: "",

			size:
				"size" in content && typeof content.size === "number"
					? content.size
					: 0,
		};
	}

	return {
		attachmentId: "",
		fileName: "",
		mimeType: "",
		size: 0,
	};
}

function formatFileSize(size: number): string {
	if (size <= 0) {
		return "";
	}

	if (size < 1024) {
		return `${size} B`;
	}

	if (size < 1024 * 1024) {
		return `${(size / 1024).toFixed(1)} KB`;
	}

	if (size < 1024 * 1024 * 1024) {
		return `${(size / (1024 * 1024)).toFixed(1)} MB`;
	}

	return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function isPdfFile(content: FileContent): boolean {
	return (
		content.mimeType === "application/pdf" ||
		content.fileName.toLowerCase().endsWith(".pdf")
	);
}

export function FileBlockEditor({ block, shareToken }: FileBlockEditorProps) {
	const t = useTranslations("blocks");
	const buttonLabel = useUploadButtonLabel();
	const [content, setContent] = useState<FileContent>(() =>
		getFileContent(block),
	);

	const fileInputRef = useRef<HTMLInputElement>(null);

	const { data: page } = usePage(block.page_id, !shareToken);

	const uploadAttachment = useUploadAttachment();
	const notifyPlanLimit = usePlanLimitNotifier(page?.workspace_id);
	const isWithinFileSizeLimit = useFileSizeLimitGuard(page?.workspace_id);
	const [uploadPercent, setUploadPercent] = useState(0);
	const createDownloadUrl = useCreateAttachmentDownloadUrl();
	const updateBlock = useUpdatePageBlock(shareToken);

	useEffect(() => {
		setContent(getFileContent(block));
	}, [block]);

	const isPdf = Boolean(content.attachmentId) && isPdfFile(content);
	const [previewOpen, setPreviewOpen] = useState(true);
	const [previewUrl, setPreviewUrl] = useState("");
	const [previewFailed, setPreviewFailed] = useState(false);
	const { mutateAsync: requestDownloadUrl } = createDownloadUrl;

	useEffect(() => {
		if (!isPdf || !previewOpen) {
			return;
		}

		let active = true;
		setPreviewUrl("");
		setPreviewFailed(false);

		requestDownloadUrl(content.attachmentId)
			.then((result) => {
				if (active) setPreviewUrl(result.downloadUrl);
			})
			.catch(() => {
				if (active) setPreviewFailed(true);
			});

		return () => {
			active = false;
		};
	}, [isPdf, previewOpen, content.attachmentId, requestDownloadUrl]);

	const saveContent = (nextContent: FileContent) => {
		setContent(nextContent);

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: nextContent,
		});
	};

	const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];

		if (shareToken || !file || !page?.workspace_id) {
			return;
		}

		try {
			if (!(await isWithinFileSizeLimit(file))) return;

			setUploadPercent(0);
			const attachment = await uploadAttachment.mutateAsync({
				workspaceId: page.workspace_id,
				pageBlockId: block.id,
				file,
				onProgress: setUploadPercent,
			});

			saveContent({
				attachmentId: attachment.id,
				fileName: attachment.fileName,
				mimeType: attachment.mimeType,
				size: attachment.size,
			});
		} catch (error) {
			notifyPlanLimit(error);
		} finally {
			event.target.value = "";
		}
	};

	const handleDownload = async () => {
		if (!content.attachmentId) {
			return;
		}

		const result = await createDownloadUrl.mutateAsync(
			content.attachmentId,
		);

		window.open(result.downloadUrl, "_blank", "noopener,noreferrer");
	};

	if (!content.attachmentId) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<input
					ref={fileInputRef}
					type='file'
					disabled={Boolean(shareToken)}
					className='hidden'
					onChange={handleUpload}
				/>

				<div className='flex flex-col gap-2.5'>
					<div className='flex min-w-0 items-center gap-2'>
						<div className='flex shrink-0 items-center text-muted-foreground'>
							<FileIcon className='size-4' />
						</div>

						<div className='min-w-0'>
							<div className='text-[13.5px] font-medium text-muted-foreground'>{t("addFile")}</div>
						</div>
					</div>

					<div className='shrink-0'>
						<button
							type='button'
							disabled={
								!page?.workspace_id ||
								Boolean(shareToken) ||
								uploadAttachment.isPending
							}
							onClick={() => fileInputRef.current?.click()}
							className='inline-flex h-7.5 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50'
						>
							{uploadAttachment.isPending ? (
								<Loader2Icon className='size-3.5 animate-spin' />
							) : (
								<UploadIcon className='size-3.5' />
							)}

							{buttonLabel(uploadAttachment.isPending, uploadPercent)}
						</button>
					</div>
				</div>

				{uploadAttachment.isPending && (
					<div className='mt-2.5'>
						<UploadProgressBar percent={uploadPercent} />
					</div>
				)}

				{shareToken && (
					<p className='mt-2 text-xs text-muted-foreground'>
						{t("noShareUpload")}
					</p>
				)}

				{uploadAttachment.isError && !isPlanLimitError(uploadAttachment.error) && (
					<p className='mt-2 text-xs text-destructive'>
						{t("uploadFileFailed")}
					</p>
				)}
			</div>
		);
	}

	return (
		<div className='w-full overflow-hidden rounded-lg border border-border'>
			<div className='flex items-center gap-3 p-3'>
				{isPdf ? (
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
						{content.fileName}
					</p>

					<p className='text-xs text-muted-foreground'>
						{isPdf ? "PDF · " : ""}
						{formatFileSize(content.size)}
					</p>
				</div>

				<button
					type='button'
					onClick={handleDownload}
					className='inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground'
					aria-label={t("downloadFile")}
				>
					<DownloadIcon className='size-4' />
				</button>
			</div>

			{isPdf && previewOpen && (
				<div className='h-[75vh] min-h-[480px] max-h-[1000px] border-t bg-muted/30'>
					{previewFailed ? (
						<div className='flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground'>
							{t("previewFailedDownload")}
						</div>
					) : previewUrl ? (
						<iframe
							src={`${previewUrl}#view=FitH`}
							title={content.fileName}
							loading='lazy'
							className='size-full'
						/>
					) : (
						<div className='flex h-full items-center justify-center'>
							<Loader2Icon className='size-5 animate-spin text-muted-foreground' />
						</div>
					)}
				</div>
			)}
		</div>
	);
}
