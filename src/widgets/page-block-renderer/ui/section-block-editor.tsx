"use client";

import { useTranslations } from "next-intl";
import { ChevronRight, Palette, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { getBlockColor } from "@/entities/page-block/lib/block-colors";
import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	useCreatePageBlock,
	useUpdatePageBlock,
} from "@/entities/page-block/model/page-block.mutations";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { getCalloutSurface } from "@/entities/page-block/ui/read-only-block-content";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import { BlockColorMenu } from "@/widgets/page-block-editor/ui/block-color-menu";
import { InSectionProvider } from "@/widgets/page-block-editor/ui/column-scope";
import { usePageBlockEditor } from "@/widgets/page-block-editor/ui/page-block-editor-context";
import { PageBlockEditorRow } from "@/widgets/page-block-editor/ui/page-block-editor-row";

interface SectionBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

export function getSectionText(
	block: Pick<PageBlockNode, "content">,
	key: "title" | "description",
): string {
	const content = block.content;
	const value =
		content && typeof content === "object" && !Array.isArray(content)
			? content[key]
			: undefined;
	return typeof value === "string" ? value : "";
}

export function SectionBlockEditor({
	block,
	shareToken,
}: SectionBlockEditorProps) {
	const t = useTranslations("blocks");
	const [title, setTitle] = useState(() => getSectionText(block, "title"));
	const [description, setDescription] = useState(() =>
		getSectionText(block, "description"),
	);
	const [colorOpen, setColorOpen] = useState(false);
	const titleRef = useRef<HTMLInputElement>(null);
	const descriptionRef = useRef<HTMLInputElement>(null);
	const creatingChildRef = useRef(false);

	const updateBlock = useUpdatePageBlock(shareToken);
	const createBlock = useCreatePageBlock(shareToken);
	const { focusBlockId, requestFocus, clearFocus } = usePageBlockEditor();
	const isUntitledRegion = block.is_open && !title && !description;
	const hasFloatingHeader = isUntitledRegion && block.children.length > 0;

	useEffect(() => {
		setTitle(getSectionText(block, "title"));
		setDescription(getSectionText(block, "description"));
	}, [block]);

	useEffect(() => {
		if (focusBlockId !== block.id) return;
		titleRef.current?.focus();
		clearFocus();
	}, [focusBlockId, block.id, clearFocus]);

	const saveText = () => {
		if (
			title === getSectionText(block, "title") &&
			description === getSectionText(block, "description")
		) {
			return;
		}

		updateBlock.mutate({
			blockId: block.id,
			pageId: block.page_id,
			content: { ...block.content, title, description },
		});
	};

	const addChild = async () => {
		if (creatingChildRef.current) return;
		creatingChildRef.current = true;

		try {
			const created = await createBlock.mutateAsync({
				pageId: block.page_id,
				parentBlockId: block.id,
				type: PageBlockType.TEXT,
				content: { text: "" },
			});
			requestFocus(created.id);
		} finally {
			creatingChildRef.current = false;
		}
	};

	const enterBody = async () => {
		saveText();

		if (!block.is_open) {
			await updateBlock.mutateAsync({
				blockId: block.id,
				pageId: block.page_id,
				isOpen: true,
			});
		}

		const firstChild = block.children[0];
		if (firstChild) {
			requestFocus(firstChild.id);
			return;
		}

		await addChild();
	};

	const isEnter = (event: React.KeyboardEvent<HTMLInputElement>) =>
		event.key === "Enter" && !event.nativeEvent.isComposing;

	return (
		<section
			aria-label={title || t("untitledSection")}
			className={cn(
				"group/section relative w-full rounded-xl border border-border py-2.5 pr-2.5 pl-1",
				getBlockColor(block.style_config, "background_color") &&
					"border-transparent",
				getCalloutSurface(block.style_config),
			)}
		>
			<div
				className={cn(
					"grid min-h-7 grid-cols-[28px_28px_minmax(0,1fr)_auto] items-center",
					isUntitledRegion &&
						"opacity-0 transition-opacity group-hover/section:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100",
					hasFloatingHeader &&
						"-top-4 right-2.5 z-10 rounded-md group-hover/section:pointer-events-auto focus-within:pointer-events-auto [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:absolute [@media(hover:hover)]:flex [@media(hover:hover)]:w-56 [@media(hover:hover)]:border [@media(hover:hover)]:bg-popover [@media(hover:hover)]:shadow-sm",
				)}
			>
				<span aria-hidden='true' />
				<button
					type='button'
					aria-label={block.is_open ? t("collapseSection") : t("expandSection")}
					aria-expanded={block.is_open}
					onClick={() =>
						updateBlock.mutate({
							blockId: block.id,
							pageId: block.page_id,
							isOpen: !block.is_open,
						})
					}
					className='flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground'
				>
					<ChevronRight
						className={cn(
							"size-4 transition-transform duration-200",
							block.is_open && "rotate-90",
						)}
					/>
				</button>

				<input
					ref={titleRef}
					value={title}
					placeholder={t("untitledSection")}
					onChange={(event) => setTitle(event.target.value)}
					onBlur={saveText}
					onKeyDown={(event) => {
						if (!isEnter(event)) return;
						event.preventDefault();
						if (block.is_open) {
							descriptionRef.current?.focus();
							return;
						}
						void enterBody();
					}}
					className='min-h-7 min-w-0 flex-1 border-0 bg-transparent p-0 pl-1 text-base font-semibold leading-7 outline-none placeholder:text-faint'
				/>

				<div className='flex items-center gap-1.5'>
					{!block.is_open && block.children.length > 0 && (
						<span className='shrink-0 text-xs text-muted-foreground'>
							{block.children.length}{" "}
							{block.children.length === 1 ? "block" : "blocks"}
						</span>
					)}

					<Popover open={colorOpen} onOpenChange={setColorOpen}>
						<PopoverTrigger asChild>
							<button
								type='button'
								aria-label={t("sectionColor")}
								className='flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 group-hover/section:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100'
							>
								<Palette className='size-4' />
							</button>
						</PopoverTrigger>

						<PopoverContent side='bottom' align='end' className='w-56 p-0'>
							<BlockColorMenu
								block={block}
								shareToken={shareToken}
								onClose={() => setColorOpen(false)}
							/>
						</PopoverContent>
					</Popover>
				</div>
			</div>

			{block.is_open && (
				<>
					<input
						ref={descriptionRef}
						value={description}
						placeholder={t("addDescription")}
						onChange={(event) => setDescription(event.target.value)}
						onBlur={saveText}
						onKeyDown={(event) => {
							if (!isEnter(event)) return;
							event.preventDefault();
							void enterBody();
						}}
						className={cn(
							"ml-15 block min-h-6 w-[calc(100%-3.75rem)] border-0 bg-transparent p-0 text-[13.5px] leading-6 text-muted-foreground outline-none placeholder:text-transparent focus:placeholder:text-faint group-hover/section:placeholder:text-faint",
							isUntitledRegion && "h-0 min-h-0 focus:h-6",
						)}
					/>

					<InSectionProvider value>
						{block.children.length > 0 ? (
							<div
								className={cn(
									"mt-1.5 space-y-1",
									hasFloatingHeader && "[@media(hover:hover)]:mt-0",
								)}
							>
								{block.children.map((child) => (
									<PageBlockEditorRow
										key={child.id}
										block={child}
										shareToken={shareToken}
									/>
								))}
							</div>
						) : (
							<button
								type='button'
								onClick={() => void addChild()}
								className='mt-1 ml-15 flex items-center gap-1.5 rounded-md px-1 text-left text-[13px] leading-7 text-faint transition-colors hover:bg-foreground/5 hover:text-muted-foreground'
							>
								<Plus className='size-3.5' />
								{t("addBlockText")}
							</button>
						)}
					</InSectionProvider>
				</>
			)}
		</section>
	);
}
