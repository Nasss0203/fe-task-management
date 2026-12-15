"use client";

import { useTranslations } from "next-intl";
import { ImageIcon, LinkIcon, UploadIcon } from "lucide-react";
import { ChangeEvent, useEffect, useRef, useState } from "react";

import { useUploadAttachment } from "@/entities/attachment/model/page.mutations";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { usePage } from "@/entities/page/model/page.queries";
import { isPlanLimitError, usePlanLimitNotifier } from "@/features/workspace-billing";

interface ImageBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type ImageContent = Record<string, unknown> & {
	url: string;
	caption: string;
	attachmentId?: string | null;
};

function getImageContent(block: PageBlockNode): ImageContent {
	const content = block.content;

	if (content && typeof content === "object" && !Array.isArray(content)) {
		return {
			url:
				"url" in content && typeof content.url === "string"
					? content.url
					: "",
			caption:
				"caption" in content && typeof content.caption === "string"
					? content.caption
					: "",
			attachmentId:
				"attachmentId" in content &&
				typeof content.attachmentId === "string"
					? content.attachmentId
					: null,
		};
	}

	return {
		url: "",
		caption: "",
		attachmentId: null,
	};
}

export function ImageBlockEditor({ block, shareToken }: ImageBlockEditorProps) {
	const t = useTranslations("blocks");
	const [content, setContent] = useState<ImageContent>(() =>
		getImageContent(block),
	);
	const [urlInput, setUrlInput] = useState("");
	const [showEmbedInput, setShowEmbedInput] = useState(false);

	const fileInputRef = useRef<HTMLInputElement>(null);

	const { data: page } = usePage(block.page_id, !shareToken);

	const updateBlock = useUpdatePageBlock(shareToken);
	const uploadAttachment = useUploadAttachment();
	const notifyPlanLimit = usePlanLimitNotifier(page?.workspace_id);

	useEffect(() => {
		setContent(getImageContent(block));
	}, [block]);

	const saveContent = (nextContent: ImageContent) => {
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
			const attachment = await uploadAttachment.mutateAsync({
				workspaceId: page.workspace_id,
				pageBlockId: block.id,
				file,
			});

			const imageUrl = attachment.secureUrl ?? attachment.url;

			if (!imageUrl) {
				return;
			}

			saveContent({
				url: imageUrl,
				caption: "",
				attachmentId: attachment.id,
			});
		} catch (error) {
			notifyPlanLimit(error);
		} finally {
			event.target.value = "";
		}
	};

	const handleEmbed = () => {
		const url = urlInput.trim();

		if (!url) {
			return;
		}

		saveContent({
			url,
			caption: "",
			attachmentId: null,
		});

		setUrlInput("");
		setShowEmbedInput(false);
	};

	if (!content.url) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<input
					ref={fileInputRef}
					type='file'
					disabled={Boolean(shareToken)}
					accept='image/*'
					className='hidden'
					onChange={handleUpload}
				/>

				{showEmbedInput ? (
					<div className='flex items-center gap-2'>
						<div className='flex shrink-0 items-center text-muted-foreground'>
							<LinkIcon className='size-4' />
						</div>

						<input
							key='image-url-input'
							type='url'
							value={urlInput}
							autoFocus
							placeholder={t("pasteImage")}
							onChange={(event) =>
								setUrlInput(event.target.value)
							}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									handleEmbed();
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
							onClick={handleEmbed}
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
								<ImageIcon className='size-4' />
							</div>

							<div className='min-w-0'>
								<div className='text-[13.5px] font-medium text-muted-foreground'>
									{t("addImage")}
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
								<UploadIcon className='size-3.5' />

								{uploadAttachment.isPending
									? t("uploading")
									: t("upload")}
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

				{shareToken && (
					<p className='mt-2 text-xs text-muted-foreground'>
						{t("noShareUpload")}
					</p>
				)}

				{uploadAttachment.isError && !isPlanLimitError(uploadAttachment.error) && (
					<p className='mt-2 text-xs text-destructive'>
						{t("uploadImageFailed")}
					</p>
				)}
			</div>
		);
	}

	return (
		<div className='w-full'>
			<img
				src={content.url}
				alt={content.caption || t("image")}
				loading='lazy'
				decoding='async'
				className='mx-auto block max-h-[520px] max-w-full rounded-md object-contain'
			/>

			<input
				key='image-caption-input'
				value={content.caption ?? ""}
				placeholder={t("addCaption")}
				onChange={(event) => {
					setContent((current) => ({
						...current,
						caption: event.target.value,
					}));
				}}
				onBlur={() => saveContent(content)}
				className='mt-1.5 w-full border-0 bg-transparent px-0 text-center text-[13px] text-muted-foreground outline-none placeholder:text-faint'
			/>
		</div>
	);
}
