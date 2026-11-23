"use client";

import { LinkIcon } from "lucide-react";
import { useState } from "react";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import { resolveEmbed } from "@/entities/page-block/lib/resolve-embed";
import { useUpdatePageBlock } from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import {
	EmbedFrame,
	getContent,
	getString,
} from "@/entities/page-block/ui/read-only-block-content";

interface EmbedBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

export function EmbedBlockEditor({ block, shareToken }: EmbedBlockEditorProps) {
	const url = getString(getContent(block), "url");
	const embed = url ? resolveEmbed(url) : null;

	const [editing, setEditing] = useState(false);
	const [urlInput, setUrlInput] = useState(url);
	const [invalid, setInvalid] = useState(false);

	const updateBlock = useUpdatePageBlock(shareToken);

	const handleSave = () => {
		const nextUrl = urlInput.trim();
		const resolved = resolveEmbed(nextUrl);

		if (!resolved) {
			setInvalid(true);
			return;
		}

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			type: PageBlockType.EMBED,
			content: { url: nextUrl },
		});

		setInvalid(false);
		setEditing(false);
	};

	if (!embed || editing) {
		return (
			<div className='w-full rounded-lg border border-dashed border-input bg-muted/40 p-4'>
				<div className='flex items-center gap-2'>
					<div className='flex shrink-0 items-center text-muted-foreground'>
						<LinkIcon className='size-4' />
					</div>

					<input
						type='url'
						value={urlInput}
						autoFocus={editing}
						aria-label='Embed link'
						aria-invalid={invalid}
						placeholder='Paste a Figma, Maps, Gist, tweet, Vimeo, Loom or Spotify link...'
						onChange={(event) => {
							setUrlInput(event.target.value);
							setInvalid(false);
						}}
						onKeyDown={(event) => {
							if (event.key === "Enter") handleSave();

							if (event.key === "Escape" && embed) setEditing(false);
						}}
						className='h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] outline-none transition-colors placeholder:text-faint focus:border-ring focus:ring-[0.5px] focus:ring-ring'
					/>

					<button
						type='button'
						onClick={handleSave}
						disabled={!urlInput.trim()}
						className='inline-flex h-7.5 items-center rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50'
					>
						Embed
					</button>
				</div>

				{(invalid || (url && !embed)) && (
					<p role='alert' className='mt-2 text-xs text-destructive'>
						Only Figma, Google Maps, GitHub Gist, X/Twitter, Vimeo, Loom and Spotify links
						can be embedded.
					</p>
				)}
			</div>
		);
	}

	return (
		<div className='group/embed relative w-full'>
			<EmbedFrame embed={embed} title={url} />

			<button
				type='button'
				onClick={() => {
					setUrlInput(url);
					setEditing(true);
				}}
				className='absolute right-2 top-2 rounded-md border border-input bg-background/90 px-2 py-1 text-xs font-medium opacity-0 shadow-xs transition-opacity hover:bg-accent focus-visible:opacity-100 group-hover/embed:opacity-100'
			>
				Change link
			</button>
		</div>
	);
}
