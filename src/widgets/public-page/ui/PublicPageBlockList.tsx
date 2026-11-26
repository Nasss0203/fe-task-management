import { type MouseEvent, useMemo } from "react";

import { AttachmentUrlSourceProvider } from "@/entities/page-block/model/attachment-url-source";
import { publicSiteApi } from "@/entities/public-site/api/public-site.api";
import { buildPublicPageBlockTree } from "@/entities/public-site/lib/build-public-page-block-tree";
import type { PublicPageBlock } from "@/entities/public-site/model/public-site.types";
import { cn } from "@/shared/lib/utils";
import { ReadOnlyPageBlockRenderer } from "@/widgets/page-block/ui/read-only-page-block-renderer";

interface PublicPageBlockListProps {
	blocks: PublicPageBlock[];
	subdomain: string;
	path: string;
	onBlockClick?: () => void;
}

export function PublicPageBlockList({
	blocks,
	subdomain,
	path,
	onBlockClick,
}: PublicPageBlockListProps) {
	const blockTree = buildPublicPageBlockTree(blocks);
	const attachmentUrlSource = useMemo(
		() => ({
			scope: `public-site:${subdomain}:${path}`,
			createDownloadUrl: (attachmentId: string) =>
				publicSiteApi.createAttachmentDownloadUrl(
					subdomain,
					path,
					attachmentId,
				),
		}),
		[subdomain, path],
	);

	if (blockTree.length === 0) {
		return null;
	}

	// Links, controls and text selection keep working as before.
	const handleClick = (event: MouseEvent) => {
		const target = event.target as HTMLElement;
		if (
			!onBlockClick ||
			target.closest("a, button, input, video, audio, iframe") ||
			window.getSelection()?.toString()
		) {
			return;
		}
		onBlockClick();
	};

	return (
		<AttachmentUrlSourceProvider value={attachmentUrlSource}>
			<div
				className='pointer-events-auto w-full min-w-0 max-w-full select-text space-y-2 [&_[data-empty-placeholder]]:hidden'
				data-testid='public-block-list'
			>
				{blockTree.map((block) => (
					<div
						key={block.id}
						className={cn(
							"min-w-0 py-0.5",
							onBlockClick && "cursor-text rounded-md hover:bg-muted/40",
						)}
						onClick={handleClick}
					>
						<ReadOnlyPageBlockRenderer
							block={block}
							disableDatabaseView
						/>
					</div>
				))}
			</div>
		</AttachmentUrlSourceProvider>
	);
}
