"use client";

import { useTranslations } from "next-intl";
import { LinkIcon, Loader2Icon, MusicIcon, UploadIcon } from "lucide-react";
import { ChangeEvent, useEffect, useRef, useState } from "react";

import {
	useCreateAttachmentDownloadUrl,
	useUploadAttachment,
} from "@/entities/attachment/model/page.mutations";
import { AUDIO_ACCEPT, isHttpAudioUrl } from "@/entities/page-block/lib/audio-url";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { usePage } from "@/entities/page/model/page.queries";
import {
	isPlanLimitError,
	useFileSizeLimitGuard,
	usePlanLimitNotifier,
} from "@/features/workspace-billing";
import { UploadProgressBar, useUploadButtonLabel } from "./upload-progress";

interface AudioBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type AudioContent = Record<string, unknown> & {
	url: string;
	attachmentId: string | null;
	fileName: string;
	mimeType: string;
	caption: string;
};

function readString(content: Record<string, unknown>, key: string): string {
	const value = content[key];
	return typeof value === "string" ? value : "";
}

function getAudioContent(block: PageBlockNode): AudioContent {
	const content =
		block.content && typeof block.content === "object" && !Array.isArray(block.content)
			? block.content
			: {};

	return {
		url: readString(content, "url"),
		attachmentId: readString(content, "attachmentId") || null,
		fileName: readString(content, "fileName"),
		mimeType: readString(content, "mimeType"),
		caption: readString(content, "caption"),
	};
}

const secondaryButton =
	"inline-flex h-7.5 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50";

export function AudioBlockEditor({ block, shareToken }: AudioBlockEditorProps) {
	const t = useTranslations("blocks");
	const buttonLabel = useUploadButtonLabel();
	const [content, setContent] = useState<AudioContent>(() => getAudioContent(block));
	const [urlInput, setUrlInput] = useState("");
	const [showUrlInput, setShowUrlInput] = useState(false);
	const [signedUrl, setSignedUrl] = useState("");
	const [signedUrlRound, setSignedUrlRound] = useState(0);
	const [uploadPercent, setUploadPercent] = useState(0);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const { data: page } = usePage(block.page_id, !shareToken);
	const uploadAttachment = useUploadAttachment();
	const notifyPlanLimit = usePlanLimitNotifier(page?.workspace_id);
	const isWithinFileSizeLimit = useFileSizeLimitGuard(page?.workspace_id);
	const createDownloadUrl = useCreateAttachmentDownloadUrl();
	const updateBlock = useUpdatePageBlock(shareToken);

	useEffect(() => {
		setContent(getAudioContent(block));
	}, [block]);

	useEffect(() => {
		if (!content.attachmentId) {
			setSignedUrl("");
			return;
		}

		let active = true;
		createDownloadUrl
			.mutateAsync(content.attachmentId)
			.then((result) => {
				if (active) setSignedUrl(result.downloadUrl);
			})
			.catch(() => {
				if (active) setSignedUrl("");
			});

		return () => {
			active = false;
		};
	}, [content.attachmentId, signedUrlRound]);

	const saveContent = (nextContent: AudioContent) => {
		setContent(nextContent);
		updateBlock.mutate({ blockId: block.id, pageId: block.page_id, content: nextContent });
	};

	const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (shareToken || !file || !page?.workspace_id) return;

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
				url: "",
				attachmentId: attachment.id,
				fileName: attachment.fileName,
				mimeType: attachment.mimeType,
				caption: "",
			});
		} catch (error) {
			notifyPlanLimit(error);
		} finally {
			event.target.value = "";
		}
	};

	const handleSaveUrl = () => {
		const url = urlInput.trim();
		if (!isHttpAudioUrl(url)) return;

		saveContent({ url, attachmentId: null, fileName: "", mimeType: "", caption: "" });
		setUrlInput("");
		setShowUrlInput(false);
	};

	if (!content.url && !content.attachmentId) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<input
					ref={fileInputRef}
					type='file'
					disabled={Boolean(shareToken)}
					accept={AUDIO_ACCEPT}
					className='hidden'
					aria-label={t("uploadAudio")}
					onChange={handleUpload}
				/>

				{showUrlInput ? (
					<div className='flex items-center gap-2'>
						<LinkIcon className='size-4 shrink-0 text-muted-foreground' />
						<input
							type='url'
							value={urlInput}
							autoFocus
							placeholder={t("pasteAudio")}
							onChange={(event) => setUrlInput(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") handleSaveUrl();
								if (event.key === "Escape") {
									setShowUrlInput(false);
									setUrlInput("");
								}
							}}
							className='h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] outline-none transition-colors placeholder:text-faint focus:border-ring focus:ring-[0.5px] focus:ring-ring'
						/>
						<button
							type='button'
							onClick={handleSaveUrl}
							disabled={!isHttpAudioUrl(urlInput.trim())}
							className='inline-flex h-7.5 items-center rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50'
						>
							{t("embed")}
						</button>
					</div>
				) : (
					<div className='flex flex-col gap-2.5'>
						<div className='flex items-center gap-2 text-[13.5px] font-medium text-muted-foreground'>
							<MusicIcon className='size-4 shrink-0' />
							{t("addAudio")}
						</div>

						<div className='flex shrink-0 items-center gap-2'>
							<button
								type='button'
								disabled={!page?.workspace_id || Boolean(shareToken) || uploadAttachment.isPending}
								onClick={() => fileInputRef.current?.click()}
								className={secondaryButton}
							>
								{uploadAttachment.isPending ? (
									<Loader2Icon className='size-3.5 animate-spin' />
								) : (
									<UploadIcon className='size-3.5' />
								)}
								{buttonLabel(uploadAttachment.isPending, uploadPercent)}
							</button>

							<button
								type='button'
								disabled={uploadAttachment.isPending}
								onClick={() => setShowUrlInput(true)}
								className={secondaryButton}
							>
								<LinkIcon className='size-3.5' />
								{t("embedLink")}
							</button>
						</div>
					</div>
				)}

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
					<p className='mt-2 text-xs text-destructive'>{t("uploadAudioFailed")}</p>
				)}
			</div>
		);
	}

	const source = content.attachmentId ? signedUrl : content.url;

	return (
		<div className='w-full'>
			{source ? (
				<audio
					src={source}
					controls
					preload='metadata'
					onError={() => {
						if (content.attachmentId) {
							setSignedUrlRound((round) => (round < 3 ? round + 1 : round));
						}
					}}
					className='w-full'
				/>
			) : createDownloadUrl.isPending ? (
				<div className='flex h-14 w-full items-center justify-center rounded-md border bg-muted/20'>
					<Loader2Icon className='size-5 animate-spin text-muted-foreground' />
				</div>
			) : (
				<div className='rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive'>
					{t("loadAudioFailed")}
				</div>
			)}

			{content.fileName && (
				<div className='mt-1 truncate text-xs text-muted-foreground'>{content.fileName}</div>
			)}

			<input
				value={content.caption}
				placeholder={t("addCaption")}
				onChange={(event) =>
					setContent((current) => ({ ...current, caption: event.target.value }))
				}
				onBlur={() => saveContent(content)}
				className='mt-1.5 w-full border-0 bg-transparent px-0 text-[13px] text-muted-foreground outline-none placeholder:text-faint'
			/>
		</div>
	);
}
