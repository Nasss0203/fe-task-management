"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import type { TemplatePreviewInteractions } from "../model/template-preview-interactions";

import type {
	PageTemplate,
	TemplateBlock,
	TemplateDatabaseSnapshot,
} from "@/entities/template";
import {
	PageContent,
	PageCover,
	PageHeader,
} from "@/entities/page/ui/page-surface";
import { PreviewEditingContext } from "./editable-text-block";
import {
	buildTemplateBlockTree,
	TemplateBlockRenderer,
} from "./template-block-renderer";

export interface TemplateSnapshotRendererProps extends TemplatePreviewInteractions {
	template?: PageTemplate | null;
	blocks?: TemplateBlock[];
	databases?: TemplateDatabaseSnapshot[];
}

/** Pure serialized snapshot presentation, shared by public preview and thumbnail rendering. */
export function TemplateSnapshotRenderer({
	template,
	blocks = [],
	databases = [],
	mode = "readonly",
	...interactions
}: TemplateSnapshotRendererProps) {
	const t = useTranslations("templatePreview");
	const blockTree = buildTemplateBlockTree(blocks);
	const [editingId, setEditingId] = useState<string | null>(null);
	const editing = useMemo(() => ({ editingId, setEditingId }), [editingId]);

	return (
		<PreviewEditingContext.Provider value={editing}>
			<div className='w-full min-w-0 bg-background pb-16 text-foreground'>
				{template?.cover_url && (
					<PageCover url={template.cover_url} title={template.name} />
				)}

				<PageHeader icon={template?.icon} title={template?.name} />

				<PageContent>
					{blockTree.length ? (
						<div className='w-full min-w-0 max-w-full space-y-2'>
							{blockTree.map((block) => (
								<div key={block.id} className='min-w-0 py-0.5'>
									<TemplateBlockRenderer
										{...interactions}
										block={block}
										databases={databases}
										mode={mode}
									/>
								</div>
							))}
						</div>
					) : (
						<div className='min-h-32 py-10 text-sm text-muted-foreground'>
							{t("emptyPage")}
						</div>
					)}
				</PageContent>
			</div>
		</PreviewEditingContext.Provider>
	);
}
