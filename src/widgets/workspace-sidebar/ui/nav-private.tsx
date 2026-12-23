"use client";

import { Ellipsis, MoreHorizontal, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
	buildPageTree,
	getPageTreeHref,
	withDatabaseNodes,
} from "@/entities/page/lib/build-page-tree";
import {
	useMovePageToTrash,
} from "@/entities/page/model/page.mutations";
import type { Page, WorkspaceDatabase } from "@/entities/page/model/page.types";
import { PageTree } from "@/entities/page/ui/page-tree";

import { CreatePageDialog } from "@/widgets/create-page";
import { PageActionsMenu } from "@/features/page/page-actions/ui/page-actions-menu";
import { usePageCsvImport } from "@/widgets/database-view/ui/database-view-import-dialog";

import { prefetchRoute } from "@/shared/lib/prefetch-route";
import { Button } from "@/shared/ui/button";

import { SidebarPageSection } from "@/widgets/workspace-sidebar/ui/sidebar-page-section";

interface TeamspaceOption {
	id: string;
	name: string;
}

interface NavPrivatePagesProps {
	workspaceId: string;
	pages: Page[];
	databases: WorkspaceDatabase[];
	teamspaces: TeamspaceOption[];
	activePageId?: string;
}

export function NavPrivatePages({
	workspaceId,
	pages,
	databases,
	teamspaces,
	activePageId,
}: NavPrivatePagesProps) {
	const t = useTranslations("sidebar");

	const router = useRouter();

	const movePageToTrashMutation = useMovePageToTrash();

	const [createDialogOpen, setCreateDialogOpen] = useState(false);
	const csvImport = usePageCsvImport("child_page");

	const [selectedParentPageId, setSelectedParentPageId] = useState<
		string | null
	>(null);

	const privatePages = pages.filter((page) => page.teamspace_id === null);

	const privatePageTree = buildPageTree(
		withDatabaseNodes(privatePages, databases),
	);

	const handleOpenCreateRootPage = () => {
		setSelectedParentPageId(null);
		setCreateDialogOpen(true);
	};

	const handleOpenCreateChildPage = (parentPageId: string) => {
		setSelectedParentPageId(parentPageId);
		setCreateDialogOpen(true);
	};

	const selectedParentPage = pages.find(
		(page) => page.id === selectedParentPageId,
	);

	const handleDialogOpenChange = (open: boolean) => {
		setCreateDialogOpen(open);

		if (!open) {
			setSelectedParentPageId(null);
		}
	};

	const handleMovePageToTrash = (page: Page) => {
		movePageToTrashMutation.mutate({
			pageId: page.id,
			workspaceId: page.workspace_id,
		});
	};

	return (
		<>
			<SidebarPageSection
				title={t("private")}
				headerActions={
					<>
						<Button
							type='button'
							variant='ghost'
							size='icon'
							className={[
								"h-6 w-6",
								"hover:bg-sidebar-accent",
							].join(" ")}
							onClick={handleOpenCreateRootPage}
						>
							<Plus size={13} />
						</Button>

						<Button
							type='button'
							variant='ghost'
							size='icon'
							className={[
								"h-6 w-6",
								"hover:bg-sidebar-accent",
							].join(" ")}
						>
							<Ellipsis size={13} />
						</Button>
					</>
				}
			>
				<PageTree
					pages={privatePageTree}
					activePageId={activePageId}
					onOpenPage={(page) => {
						router.push(getPageTreeHref(page));
					}}
					onPrefetchPage={(page) => {
						prefetchRoute(router, getPageTreeHref(page));
					}}
					onCreateChild={(page) => {
						handleOpenCreateChildPage(page.id);
					}}
					renderActions={(page) =>
						"kind" in page ? null : (
							<PageActionsMenu
								page={page}
								pages={pages}
								teamspaces={teamspaces}
								onMoveToTrash={handleMovePageToTrash}
								onImportCsv={csvImport.openFor}
							>
								<button
									type='button'
									aria-label={t("morePageActions")}
									className={[
										"flex size-6 shrink-0 items-center justify-center rounded-sm",
										"text-muted-foreground",
										"hover:bg-sidebar-accent-foreground/10",
										"hover:text-sidebar-foreground",
									].join(" ")}
									onClick={(event) => {
										event.stopPropagation();
									}}
								>
									<MoreHorizontal className='size-3.5' />
								</button>
							</PageActionsMenu>
						)
					}
				/>
			</SidebarPageSection>

			{csvImport.dialog}

			<CreatePageDialog
				open={createDialogOpen}
				onOpenChange={handleDialogOpenChange}
				workspaceId={workspaceId}
				defaultLocation={
					selectedParentPage
						? { teamspaceId: null, parentPage: selectedParentPage }
						: undefined
				}
			/>
		</>
	);
}
