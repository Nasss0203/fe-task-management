"use client";

import { useTranslations } from "next-intl";
import { LinkIcon, Loader2Icon, UploadIcon, VideoIcon } from "lucide-react";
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

interface VideoBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type VideoContent = Record<string, unknown> & {
	url: string;
	attachmentId: string | null;
	fileName: string;
	mimeType: string;
	caption: string;
};

function getVideoContent(block: PageBlockNode): VideoContent {
	const content = block.content;

	if (content && typeof content === "object" && !Array.isArray(content)) {
		return {
			url:
				"url" in content && typeof content.url === "string"
					? content.url
					: "",

			attachmentId:
				"attachmentId" in content &&
				typeof content.attachmentId === "string"
					? content.attachmentId
					: null,

			fileName:
				"fileName" in content && typeof content.fileName === "string"
					? content.fileName
					: "",

			mimeType:
				"mimeType" in content && typeof content.mimeType === "string"
					? content.mimeType
					: "",

			caption:
				"caption" in content && typeof content.caption === "string"
					? content.caption
					: "",
		};
	}

	return {
		url: "",
		attachmentId: null,
		fileName: "",
		mimeType: "",
		caption: "",
	};
}

function getYoutubeEmbedUrl(url: string): string | null {
	try {
		const parsedUrl = new URL(url);

		if (parsedUrl.hostname === "youtu.be") {
			const videoId = parsedUrl.pathname.split("/").filter(Boolean)[0];

			return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
		}

		if (
			parsedUrl.hostname === "youtube.com" ||
			parsedUrl.hostname === "www.youtube.com"
		) {
			if (parsedUrl.pathname === "/watch") {
				const videoId = parsedUrl.searchParams.get("v");

				return videoId
					? `https://www.youtube.com/embed/${videoId}`
					: null;
			}

			if (parsedUrl.pathname.startsWith("/embed/")) {
				return url;
			}

			if (parsedUrl.pathname.startsWith("/shorts/")) {
				const videoId = parsedUrl.pathname
					.split("/")
					.filter(Boolean)[1];

				return videoId
					? `https://www.youtube.com/embed/${videoId}`
					: null;
			}
		}
	} catch {
		return null;
	}

	return null;
}

function isDirectVideoUrl(url: string): boolean {
	try {
		const parsedUrl = new URL(url);

		const pathname = parsedUrl.pathname.toLowerCase();

		return (
			pathname.endsWith(".mp4") ||
			pathname.endsWith(".webm") ||
			pathname.endsWith(".ogg")
		);
	} catch {
		return false;
	}
}

export function VideoBlockEditor({ block, shareToken }: VideoBlockEditorProps) {
	const t = useTranslations("blocks");
	const buttonLabel = useUploadButtonLabel();
	const [content, setContent] = useState<VideoContent>(() =>
		getVideoContent(block),
	);

	const [urlInput, setUrlInput] = useState("");
	const [showEmbedInput, setShowEmbedInput] = useState(false);
	const [signedVideoUrl, setSignedVideoUrl] = useState("");

	const fileInputRef = useRef<HTMLInputElement>(null);

	const { data: page } = usePage(block.page_id, !shareToken);

	const uploadAttachment = useUploadAttachment();
	const notifyPlanLimit = usePlanLimitNotifier(page?.workspace_id);
	const isWithinFileSizeLimit = useFileSizeLimitGuard(page?.workspace_id);
	const [uploadPercent, setUploadPercent] = useState(0);
	const createDownloadUrl = useCreateAttachmentDownloadUrl();
	const updateBlock = useUpdatePageBlock(shareToken);

	useEffect(() => {
		setContent(getVideoContent(block));
	}, [block]);

	useEffect(() => {
		if (!content.attachmentId) {
			setSignedVideoUrl("");
			return;
		}

		let active = true;

		const loadVideoUrl = async () => {
			try {
				const result = await createDownloadUrl.mutateAsync(
					content.attachmentId!,
				);

				if (active) {
					setSignedVideoUrl(result.downloadUrl);
				}
			} catch {
				if (active) {
					setSignedVideoUrl("");
				}
			}
		};

		void loadVideoUrl();

		return () => {
			active = false;
		};
	}, [content.attachmentId]);

	const saveContent = (nextContent: VideoContent) => {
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

		if (!url) {
			return;
		}

		saveContent({
			url,
			attachmentId: null,
			fileName: "",
			mimeType: "",
			caption: "",
		});

		setUrlInput("");
		setShowEmbedInput(false);
	};

	const isEmpty = !content.url && !content.attachmentId;

	if (isEmpty) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<input
					ref={fileInputRef}
					type='file'
					disabled={Boolean(shareToken)}
					accept='video/mp4,video/webm,video/ogg'
					className='hidden'
					onChange={handleUpload}
				/>

				{showEmbedInput ? (
					<div className='flex items-center gap-2'>
						<div className='flex shrink-0 items-center text-muted-foreground'>
							<LinkIcon className='size-4' />
						</div>

						<input
							type='url'
							value={urlInput}
							autoFocus
							placeholder={t("pasteVideo")}
							onChange={(event) =>
								setUrlInput(event.target.value)
							}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									handleSaveUrl();
								}

								if (event.key === "Escape") {
									setShowEmbedInput(false);
									setUrlInput("");
								}
							}}
							className='h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] outline-none transition-colors placeholder:text-faint focus:border-ring focus:ring-[0.5px] focus:ring-ring'
						/>

						<button
							type='button'
							onClick={handleSaveUrl}
							disabled={!urlInput.trim()}
							className='inline-flex h-7.5 items-center rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50'
						>
							{t("embed")}
						</button>
					</div>
				) : (
					<div className='flex flex-col gap-2.5'>
						<div className='flex min-w-0 items-center gap-2'>
							<div className='flex shrink-0 items-center text-muted-foreground'>
								<VideoIcon className='size-4' />
							</div>

							<div className='min-w-0'>
								<div className='text-[13.5px] font-medium text-muted-foreground'>
									{t("addVideo")}
								</div>
							</div>
						</div>

						<div className='flex shrink-0 items-center gap-2'>
							<button
								type='button'
								disabled={
									!page?.workspace_id ||
									Boolean(shareToken) ||
									uploadAttachment.isPending
								}
								onClick={() =>
									fileInputRef.current?.click()
								}
								className='inline-flex h-7.5 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50'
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
								onClick={() => setShowEmbedInput(true)}
								className='inline-flex h-7.5 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50'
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
					<p className='mt-2 text-xs text-destructive'>
						{t("uploadVideoFailed")}
					</p>
				)}
			</div>
		);
	}

	const youtubeEmbedUrl = content.url
		? getYoutubeEmbedUrl(content.url)
		: null;

	const directVideo = content.url ? isDirectVideoUrl(content.url) : false;

	return (
		<div className='w-full'>
			{content.attachmentId ? (
				createDownloadUrl.isPending && !signedVideoUrl ? (
					<div className='flex aspect-video w-full items-center justify-center rounded-md border bg-muted/20'>
						<Loader2Icon className='size-5 animate-spin text-muted-foreground' />
					</div>
				) : signedVideoUrl ? (
					<video
						src={signedVideoUrl}
						controls
						preload='metadata'
						className='max-h-[520px] w-full rounded-md bg-black'
					/>
				) : (
					<div className='rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive'>
						{t("loadVideoFailed")}
					</div>
				)
			) : youtubeEmbedUrl ? (
				<div className='aspect-video w-full overflow-hidden rounded-md'>
					<iframe
						src={youtubeEmbedUrl}
						title={content.caption || t("youtubeVideo")}
						className='size-full border-0'
						loading='lazy'
						allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
						allowFullScreen
					/>
				</div>
			) : directVideo ? (
				<video
					src={content.url}
					controls
					preload='metadata'
					className='max-h-[520px] w-full rounded-md bg-black'
				/>
			) : (
				<div className='rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive'>
					{t("unsupportedVideo")}
				</div>
			)}

			<input
				value={content.caption}
				placeholder={t("addCaption")}
				onChange={(event) => {
					setContent((current) => ({
						...current,
						caption: event.target.value,
					}));
				}}
				onBlur={() => saveContent(content)}
				className='mt-1.5 w-full border-0 bg-transparent px-0 text-[13px] text-muted-foreground outline-none placeholder:text-faint'
			/>
		</div>
	);
}
