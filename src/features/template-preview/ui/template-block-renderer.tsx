import { useTranslations } from "next-intl";
import { assignListNumbers } from "@/entities/page-block/lib/assign-list-numbers";
import {
	assignTocHeadings,
	type TocHeading,
} from "@/entities/page-block/lib/assign-toc-headings";
import {
	getCalloutIcon,
	ListMarker,
	ReadOnlyBookmarkBlock,
	ReadOnlyCalloutBlock,
	ReadOnlyEmbedBlock,
	ReadOnlyListBlock,
	ReadOnlyMermaidBlock,
	TableOfContentsBlock,
	ReadOnlyCodeBlock,
	ReadOnlyFileBlock,
	ReadOnlyHeadingBlock,
	ReadOnlyImageBlock,
	ReadOnlyQuoteBlock,
	ReadOnlySimpleTableBlock,
	ReadOnlyTextBlock,
	ReadOnlyTodoBlock,
	ReadOnlyAudioBlock,
	ReadOnlyVideoBlock,
} from "@/entities/page-block/ui/read-only-block-content";
import { BlockColorFrame } from "@/entities/page-block/ui/block-color-frame";
import {
	ReadOnlyColumnList,
	ReadOnlySectionBlock,
} from "@/entities/page-block/ui/read-only-layout-blocks";
import type {
	TemplateBlock,
	TemplateDatabaseSnapshot,
} from "@/entities/template";
import { canInteract } from "@/shared/model/interaction-mode";
import { NativeCheckbox } from "@/shared/ui/native-checkbox";
import { Separator } from "@/shared/ui/separator";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { TemplatePreviewInteractions } from "../model/template-preview-interactions";
import { EDITABLE_TEXT_TYPES, EditableTextBlock } from "./editable-text-block";
import { TemplateDatabasePreview } from "./template-database-preview";

export interface TemplateBlockNode extends TemplateBlock {
	children?: TemplateBlockNode[];
	list_number?: number;
	toc_headings?: TocHeading[];
}
interface TemplateBlockRendererProps extends TemplatePreviewInteractions {
	block: TemplateBlockNode;
	databases: TemplateDatabaseSnapshot[];
}

function blockText(block: TemplateBlockNode) {
	const content = block.content ?? {};
	return typeof content.text === "string" ? content.text : (block.title ?? "");
}

function editingPrefix(block: TemplateBlockNode, type: string) {
	const content: Record<string, unknown> = { ...(block.content ?? {}), text: blockText(block) };
	if (type === "TODO") {
		return (
			<NativeCheckbox
				checked={content.checked === true}
				readOnly
				aria-hidden='true'
				tabIndex={-1}
				className='mt-1 shrink-0'
			/>
		);
	}
	if (type === "LIST" || type === "BULLETED_LIST" || type === "NUMBERED_LIST") {
		return (
			<ListMarker number={type === "NUMBERED_LIST" ? block.list_number : undefined} />
		);
	}
	if (type === "CALLOUT") {
		return (
			<span aria-hidden='true' className='text-lg leading-6'>
				{getCalloutIcon({ content, style_config: block.style_config })}
			</span>
		);
	}
	return undefined;
}

export function TemplateBlockRenderer(props: TemplateBlockRendererProps) {
	return (
		<BlockColorFrame block={props.block}>
			<TemplateBlockContent {...props} />
		</BlockColorFrame>
	);
}

function TemplateBlockContent(props: TemplateBlockRendererProps) {
	const { block, mode = "readonly", onBlockTextChange } = props;
	const type = block.type.toUpperCase();

	if (!onBlockTextChange || !canInteract(mode) || !EDITABLE_TEXT_TYPES.has(type)) {
		return <TemplateBlockLeaf {...props} />;
	}

	return (
		<EditableTextBlock
			blockId={block.id}
			type={type}
			level={block.style_config?.level}
			text={blockText(block)}
			prefix={editingPrefix(block, type)}
			onTextChange={onBlockTextChange}
			onInsertAfter={props.onInsertTextBlockAfter}
			onDelete={props.onDeleteBlock}
		>
			<TemplateBlockLeaf {...props} />
		</EditableTextBlock>
	);
}

function TemplateBlockLeaf(props: TemplateBlockRendererProps) {
	const t = useTranslations("templatePreview");
	const {
		block,
		databases,
		mode = "readonly",
		onDatabaseValueChange,
		onDatabaseViewChange,
		onTodoCheckedChange,
	} = props;
	const type = block.type.toUpperCase();
	const content = block.content ?? {};
	const text = blockText(block);
	// Legacy title-only snapshot blocks still use the same presentational leaves.
	const visualBlock = {
		content: { ...content, text },
		style_config: block.style_config,
	};
	const renderChild = (child: TemplateBlockNode) => (
		<div key={child.id} className='min-w-0 py-0.5'>
			<TemplateBlockRenderer {...props} block={child} />
		</div>
	);
	switch (type) {
		case "HEADER":
		case "HEADING":
			return <ReadOnlyHeadingBlock block={visualBlock} />;
		case "TEXT":
		case "PARAGRAPH":
			return <ReadOnlyTextBlock block={visualBlock} />;
		case "TODO":
			return (
				<ReadOnlyTodoBlock
					block={visualBlock}
					mode={mode}
					onCheckedChange={
						onTodoCheckedChange
							? (checked) =>
									onTodoCheckedChange(block.id, checked)
							: undefined
					}
				/>
			);
		case "QUOTE":
			return <ReadOnlyQuoteBlock block={visualBlock} />;
		case "CODE":
			return <ReadOnlyCodeBlock block={visualBlock} />;
		case "TABLE_SIMPLE":
		case "TABLE":
			return <ReadOnlySimpleTableBlock block={visualBlock} />;
		case "IMAGE":
			return <ReadOnlyImageBlock block={visualBlock} />;
		case "FILE":
			return <ReadOnlyFileBlock block={visualBlock} />;
		case "VIDEO":
			return <ReadOnlyVideoBlock block={visualBlock} />;
		case "AUDIO":
			return <ReadOnlyAudioBlock block={visualBlock} />;
		case "BOOKMARK":
			return <ReadOnlyBookmarkBlock block={visualBlock} />;
		case "DIVIDER":
			return <Separator className='w-full' />;
		case "DATABASE_VIEW":
			return (
				<TemplateDatabasePreview
					block={block}
					databases={databases}
					mode={mode}
					onDatabaseValueChange={onDatabaseValueChange}
					onDatabaseViewChange={onDatabaseViewChange}
					onAddRow={props.onAddRow}
					onDeleteRow={props.onDeleteRow}
				/>
			);
		case "SECTION":
			return <ReadOnlySectionBlock block={block} renderChild={renderChild} />;
		case "COLUMN_LIST":
			return <ReadOnlyColumnList block={block} renderChild={renderChild} />;
		case "TOGGLE": {
			const open = block.is_open ?? true;
			return (
				<div className='w-full'>
					<div
						className='flex min-h-6 w-full items-start rounded-sm text-left'
						aria-expanded={open}
					>
						<span className='flex h-6 w-[22px] shrink-0 items-center text-muted-foreground'>
							{open ? (
								<ChevronDown className='size-4' />
							) : (
								<ChevronRight className='size-4' />
							)}
						</span>
						<p className='min-h-6 whitespace-pre-wrap text-[15px] font-medium leading-6'>
							{text}
						</p>
					</div>
					{open && (
						<div className='pl-[22px] space-y-2'>
							{block.children?.map((child) => (
								<TemplateBlockRenderer
									key={child.id}
									{...props}
									block={child}
								/>
							))}
						</div>
					)}
				</div>
			);
		}
		case "LIST":
		case "BULLETED_LIST":
		case "NUMBERED_LIST":
			return (
				<ReadOnlyListBlock
					block={visualBlock}
					number={type === "NUMBERED_LIST" ? block.list_number : undefined}
				/>
			);
		case "CALLOUT":
			return <ReadOnlyCalloutBlock block={visualBlock} />;
		case "TABLE_OF_CONTENTS":
			return <TableOfContentsBlock headings={block.toc_headings ?? []} />;
		case "MERMAID":
			return <ReadOnlyMermaidBlock block={{ ...visualBlock, is_open: block.is_open }} />;
		case "EMBED":
		case "FIGMA":
		case "GOOGLE_MAPS":
		case "GITHUB_GIST":
		case "TWEET":
			return <ReadOnlyEmbedBlock block={visualBlock} />;
		default:
			return (
				<div className='min-h-7 text-sm text-muted-foreground'>
					{t("unsupportedBlock", { type: block.type })}
				</div>
			);
	}
}

/**
 * Builds a hierarchical tree from flat template blocks based on parent_block_id and order_index.
 */
export function buildTemplateBlockTree(
	blocks: TemplateBlock[],
): TemplateBlockNode[] {
	if (!blocks || blocks.length === 0) return [];

	const blockMap = new Map<string, TemplateBlockNode>();
	for (const block of blocks) {
		blockMap.set(block.id, { ...block, children: [] });
	}

	const rootNodes: TemplateBlockNode[] = [];

	for (const block of blocks) {
		const node = blockMap.get(block.id)!;
		if (block.parent_block_id && blockMap.has(block.parent_block_id)) {
			const parent = blockMap.get(block.parent_block_id)!;
			parent.children = parent.children || [];
			parent.children.push(node);
		} else {
			rootNodes.push(node);
		}
	}

	const sortTree = (nodes: TemplateBlockNode[]) => {
		nodes.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
		assignListNumbers(nodes);
		for (const n of nodes) {
			if (n.children && n.children.length > 0) {
				sortTree(n.children);
			}
		}
	};

	sortTree(rootNodes);
	assignTocHeadings(rootNodes);
	return rootNodes;
}
