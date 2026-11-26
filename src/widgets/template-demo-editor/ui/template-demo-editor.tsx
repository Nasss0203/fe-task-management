"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import { usePageBlocks } from "@/entities/page-block/model/page-block.queries";
import { usePage } from "@/entities/page/model/page.queries";
import {
	PageContent,
	PageCover,
	PageHeader,
	PageSkeleton,
} from "@/entities/page/ui/page-surface";
import { EditablePageTitle } from "@/features/page/ui/editable-page-title";
import { installSandboxAdapter } from "@/features/template-preview/model/sandbox/sandbox-adapter";
import { isSandboxPath } from "@/features/template-preview/model/sandbox/sandbox-router";
import { useTemplateSandboxStore } from "@/features/template-preview/model/sandbox/template-sandbox.store";
import { PageBlockList } from "@/widgets/page-block-editor/ui/page-block-list";

const sandboxStore = {
	get: () => useTemplateSandboxStore.getState().current,
	set: (state: Parameters<ReturnType<typeof useTemplateSandboxStore.getState>["replace"]>[0]) =>
		useTemplateSandboxStore.getState().replace(state),
};

export function useResetTemplateDemo() {
	const queryClient = useQueryClient();

	return () => {
		const { current, initial, reset } = useTemplateSandboxStore.getState();
		reset();
		void queryClient.invalidateQueries({
			predicate: (query) => {
				const key = `/${query.queryKey.map(String).join("/")}`;
				return Boolean(
					(current && isSandboxPath(current, key)) ||
						(initial && isSandboxPath(initial, key)),
				);
			},
		});
	};
}

function DemoPage({ pageId }: { pageId: string }) {
	const { data: page, isLoading } = usePage(pageId);
	const { data: blocks = [], isLoading: isBlocksLoading } = usePageBlocks(pageId);
	const blockTree = useMemo(() => buildPageBlockTree(blocks), [blocks]);

	if (isLoading || isBlocksLoading || !page) return <PageSkeleton />;

	return (
		<div className='w-full min-w-0'>
			{page.cover_url && <PageCover url={page.cover_url} />}
			<PageHeader
				icon={page.icon}
				title={page.title}
				titleEditor={
					<EditablePageTitle
						key={page.title}
						pageId={page.id}
						workspaceId={page.workspace_id}
						title={page.title}
					/>
				}
			/>
			<PageContent className='mt-8'>
				<PageBlockList pageId={page.id} blocks={blockTree} canEdit />
			</PageContent>
		</div>
	);
}

const adapterListeners = new Set<() => void>();
let adapterInstalled = false;

function setAdapterInstalled(value: boolean) {
	adapterInstalled = value;
	adapterListeners.forEach((listener) => listener());
}

function subscribeToAdapter(listener: () => void) {
	adapterListeners.add(listener);
	return () => {
		adapterListeners.delete(listener);
	};
}

export function TemplateDemoEditor() {
	const pageId = useTemplateSandboxStore((state) => state.current?.page.id);
	const installed = useSyncExternalStore(
		subscribeToAdapter,
		() => adapterInstalled,
		() => false,
	);

	useEffect(() => {
		const uninstall = installSandboxAdapter(sandboxStore);
		setAdapterInstalled(true);
		return () => {
			uninstall();
			setAdapterInstalled(false);
		};
	}, []);

	if (!installed || !pageId) return <PageSkeleton />;

	return <DemoPage pageId={pageId} />;
}
