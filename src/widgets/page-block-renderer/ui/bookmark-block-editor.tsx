"use client";

import { useTranslations } from "next-intl";
import {
	BookmarkIcon,
	ExternalLinkIcon,
	Loader2Icon,
	RefreshCwIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	useResolveBookmarkMetadata,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";
import { ContentLink } from "@/entities/page-block/ui/content-link";
import { ImageWithFallback } from "@/entities/page-block/ui/image-with-fallback";

interface BookmarkBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type BookmarkContent = Record<string, unknown> & {
	url: string;
	title: string;
	description: string;
	siteName: string;
	faviconUrl: string | null;
	imageUrl: string | null;
};

function getBookmarkContent(block: PageBlockNode): BookmarkContent {
	const content = block.content;

	if (content && typeof content === "object" && !Array.isArray(content)) {
		return {
			url:
				"url" in content && typeof content.url === "string"
					? content.url
					: "",

			title:
				"title" in content && typeof content.title === "string"
					? content.title
					: "",

			description:
				"description" in content &&
				typeof content.description === "string"
					? content.description
					: "",

			siteName:
				"siteName" in content && typeof content.siteName === "string"
					? content.siteName
					: "",

			faviconUrl:
				"faviconUrl" in content &&
				typeof content.faviconUrl === "string"
					? content.faviconUrl
					: null,

			imageUrl:
				"imageUrl" in content && typeof content.imageUrl === "string"
					? content.imageUrl
					: null,
		};
	}

	return {
		url: "",
		title: "",
		description: "",
		siteName: "",
		faviconUrl: null,
		imageUrl: null,
	};
}

function normalizeUrl(value: string): string {
	const url = value.trim();

	if (!url) {
		return "";
	}

	if (/^https?:\/\//i.test(url)) {
		return url;
	}

	return `https://${url}`;
}

function getHostname(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

export function BookmarkBlockEditor({ block, shareToken }: BookmarkBlockEditorProps) {
	const t = useTranslations("blocks");
	const [content, setContent] = useState<BookmarkContent>(() =>
		getBookmarkContent(block),
	);

	const [urlInput, setUrlInput] = useState("");

	const updateBlock = useUpdatePageBlock(shareToken);
	const resolveMetadata = useResolveBookmarkMetadata();

	useEffect(() => {
		setContent(getBookmarkContent(block));
	}, [block]);

	const saveContent = (nextContent: BookmarkContent) => {
		setContent(nextContent);

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: nextContent,
		});
	};

	const handleRefresh = async () => {
		try {
			const metadata = await resolveMetadata.mutateAsync(content.url);

			saveContent({
				...content,
				url: metadata.url,
				title: metadata.title,
				description: metadata.description ?? "",
				siteName: metadata.siteName ?? "",
				faviconUrl: metadata.faviconUrl,
				imageUrl: metadata.imageUrl,
			});
		} catch {
			toast.error(t("refreshFailed"));
		}
	};

	const handleSaveUrl = async () => {
		const url = normalizeUrl(urlInput);

		if (!url) {
			return;
		}

		try {
			const metadata = await resolveMetadata.mutateAsync(url);

			saveContent({
				url: metadata.url,
				title: metadata.title,
				description: metadata.description ?? "",
				siteName: metadata.siteName ?? "",
				faviconUrl: metadata.faviconUrl,
				imageUrl: metadata.imageUrl,
			});

			setUrlInput("");
		} catch {
			// Nếu website không lấy được metadata
			// vẫn tạo bookmark cơ bản.
			saveContent({
				url,
				title: getHostname(url),
				description: url,
				siteName: getHostname(url),
				faviconUrl: null,
				imageUrl: null,
			});

			setUrlInput("");
		}
	};

	if (!content.url) {
		return (
			<div className='flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background py-1 pr-1 pl-3 transition-colors focus-within:border-ring'>
				<div className='flex shrink-0 items-center text-muted-foreground'>
					<BookmarkIcon className='size-[15px]' />
				</div>

				<input
					type='text'
					value={urlInput}
					autoFocus
					disabled={resolveMetadata.isPending}
					placeholder={t("pasteLink")}
					onChange={(event) => setUrlInput(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							void handleSaveUrl();
						}
					}}
					className='h-8 min-w-0 flex-1 border-0 bg-transparent text-[13.5px] outline-none placeholder:text-faint disabled:opacity-50'
				/>

				<button
					type='button'
					disabled={
						!urlInput.trim() ||
						resolveMetadata.isPending ||
						updateBlock.isPending
					}
					onClick={() => void handleSaveUrl()}
					className='inline-flex h-7.5 items-center gap-1.5 rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50'
				>
					{resolveMetadata.isPending && (
						<Loader2Icon className='size-3.5 animate-spin' />
					)}

					{resolveMetadata.isPending ? t("loading") : t("bookmark")}
				</button>
			</div>
		);
	}

	return (
		<div className='group/bookmark relative w-full'>
			<ContentLink
				href={content.url}
				className='group flex w-full overflow-hidden rounded-xl border border-border transition-colors hover:bg-accent/50'
			>
				<div className='min-w-0 flex flex-1 flex-col justify-between p-3'>
					<div className='min-w-0'>
						<p className='line-clamp-2 text-sm font-medium'>
							{content.title || getHostname(content.url)}
						</p>

						{content.description && (
							<p className='mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground'>
								{content.description}
							</p>
						)}
					</div>

					<div className='mt-3 flex min-w-0 items-center gap-2'>
						{content.faviconUrl ? (
							<ImageWithFallback
								src={content.faviconUrl}
								className='size-4 shrink-0 rounded-sm object-contain'
								fallback={
									<BookmarkIcon className='size-4 shrink-0 text-muted-foreground' />
								}
							/>
						) : (
							<BookmarkIcon className='size-4 shrink-0 text-muted-foreground' />
						)}

						<span className='truncate text-xs text-muted-foreground'>
							{content.siteName || getHostname(content.url)}
						</span>

						<ExternalLinkIcon className='ml-auto size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100' />
					</div>
				</div>

				{content.imageUrl && (
					<ImageWithFallback
						src={content.imageUrl}
						wrapperClassName='w-40 shrink-0 border-l'
						className='h-full min-h-28 w-full object-cover'
					/>
				)}
			</ContentLink>
			{!shareToken && (
				<button
					type='button'
					onClick={() => void handleRefresh()}
					disabled={resolveMetadata.isPending || updateBlock.isPending}
					className='absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-input bg-background/90 px-2 py-1 text-xs font-medium opacity-0 shadow-xs transition-opacity hover:bg-accent focus-visible:opacity-100 disabled:opacity-100 group-hover/bookmark:opacity-100'
				>
					<RefreshCwIcon
						className={
							resolveMetadata.isPending ? "size-3 animate-spin" : "size-3"
						}
					/>
					{resolveMetadata.isPending ? t("refreshing") : t("refresh")}
				</button>
			)}
		</div>
	);
}
