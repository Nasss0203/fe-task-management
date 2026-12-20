"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";

import type { PageBlockNode } from "@/entities/page-block/lib/build-page-block-tree";
import {
	getContent,
	getString,
} from "@/entities/page-block/ui/read-only-block-content";
import { MermaidDiagram } from "@/shared/ui/mermaid-diagram";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

const CodeBlockEditor = dynamic(
	() =>
		import("@/widgets/page-block-renderer/ui/code-block-editor").then(
			(module) => module.CodeBlockEditor,
		),
	{ loading: () => <Skeleton className='h-24 w-full' /> },
);

interface MermaidBlockEditorProps {
	block: PageBlockNode;
	shareToken?: string;
}

type MermaidTab = "preview" | "code";

export function MermaidBlockEditor({
	block,
	shareToken,
}: MermaidBlockEditorProps) {
	const t = useTranslations("blocks");
	const code = getString(getContent(block), "text");
	// Block mới chưa có code thì mở thẳng tab Code
	const [tab, setTab] = useState<MermaidTab>(() =>
		code.trim() ? "preview" : "code",
	);

	return (
		<Tabs
			value={tab}
			onValueChange={(value) => setTab(value as MermaidTab)}
			className='w-full gap-0 rounded-lg border border-border'
		>
			<div className='flex items-center border-b border-border px-3 py-2'>
				<TabsList className='h-6 gap-1 bg-transparent p-0'>
					<TabsTrigger
						value='preview'
						className='h-6 flex-none rounded-[5px] px-2 text-xs font-normal text-muted-foreground data-[state=active]:bg-sidebar-accent data-[state=active]:font-medium data-[state=active]:shadow-none'
					>
						{t("preview")}
					</TabsTrigger>
					<TabsTrigger
						value='code'
						className='h-6 flex-none rounded-[5px] px-2 text-xs font-normal text-muted-foreground data-[state=active]:bg-sidebar-accent data-[state=active]:font-medium data-[state=active]:shadow-none'
					>
						{t("code")}
					</TabsTrigger>
				</TabsList>
			</div>

			<TabsContent value='preview' className='p-5'>
				{code.trim() ? (
					<MermaidDiagram code={code} />
				) : (
					<p className='text-sm text-muted-foreground'>
						{t("noDiagram")}
					</p>
				)}
			</TabsContent>

			{/* Giữ editor trong DOM khi ẩn để chuyển tab không mất nội dung đang gõ */}
			<TabsContent
				value='code'
				forceMount
				className='p-2 data-[state=inactive]:hidden'
			>
				<CodeBlockEditor
					block={block}
					shareToken={shareToken}
					showLanguage={false}
				/>
			</TabsContent>
		</Tabs>
	);
}
