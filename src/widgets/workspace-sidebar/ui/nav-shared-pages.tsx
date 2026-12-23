"use client";

import { LogOut, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useRemovePageShare } from "@/entities/page-share/model/page-share.mutations";
import { useSharedWithMePages } from "@/entities/page-share/model/page-share.queries";
import type { SharedPage } from "@/entities/page-share/model/page-share.types";
import { buildPageTree } from "@/entities/page/lib/build-page-tree";

import { PageTree } from "@/entities/page/ui/page-tree";

import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { prefetchRoute } from "@/shared/lib/prefetch-route";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { SidebarPageSection } from "@/widgets/workspace-sidebar/ui/sidebar-page-section";

interface NavSharedPagesProps {
	activePageId?: string;
}

export function NavSharedPages({ activePageId }: NavSharedPagesProps) {
	const t = useTranslations("sidebar");
	const router = useRouter();

	const { data: sharedPages = [], isLoading } = useSharedWithMePages();
	const removeShare = useRemovePageShare();
	const [pageToLeave, setPageToLeave] = useState<SharedPage | null>(null);

	const leavePage = async () => {
		const shareId = pageToLeave?.shareId;
		if (!pageToLeave || !shareId) return;

		try {
			await removeShare.mutateAsync({ shareId, pageId: pageToLeave.id });
			setPageToLeave(null);
			if (activePageId === pageToLeave.id) router.push("/dashboard");
		} catch (error) {
			toast.error(getApiErrorMessage(error, t("leaveSharedPageFailed")));
		}
	};
	// Page shares can belong to workspaces the recipient is not a member of.
	const normalizedSharedPages = useMemo(() => {
		const sharedIds = new Set(sharedPages.map((page) => page.id));

		return sharedPages.map((page) => ({
			...page,

			parent_page_id:
				page.parent_page_id && sharedIds.has(page.parent_page_id)
					? page.parent_page_id
					: null,
		}));
	}, [sharedPages]);

	/**
	 * Flat list -> Page Tree.
	 */
	const sharedPageTree = useMemo(
		() => buildPageTree(normalizedSharedPages),
		[normalizedSharedPages],
	);

	if (isLoading || sharedPageTree.length === 0) {
		return null;
	}

	return (
		<SidebarPageSection
			title={t("sharedWithMe")}
			className='group-data-[collapsible=icon]:hidden'
		>
			<PageTree
				pages={sharedPageTree}
				activePageId={activePageId}
				onOpenPage={(page) => {
					router.push(`/page/${page.id}`);
				}}
				onPrefetchPage={(page) => {
					prefetchRoute(router, `/page/${page.id}`);
				}}
				renderActions={(page) =>
					page.shareId ? (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<button
									type='button'
									aria-label={t("morePageActions")}
									className='flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-sidebar-accent-foreground/10 hover:text-sidebar-foreground'
									onClick={(event) => event.stopPropagation()}
								>
									<MoreHorizontal className='size-3.5' />
								</button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align='start'>
								<DropdownMenuItem
									variant='destructive'
									onClick={(event) => {
										event.stopPropagation();
										setPageToLeave(page);
									}}
								>
									<LogOut className='size-4' />
									{t("leaveSharedPage")}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					) : null
				}
			/>

			<AlertDialog
				open={pageToLeave !== null}
				onOpenChange={(open) => {
					if (!open && !removeShare.isPending) setPageToLeave(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{t("leaveSharedPageTitle", {
								title: pageToLeave?.title || t("untitledPage"),
							})}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("leaveSharedPageDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={removeShare.isPending}>
							{t("cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							disabled={removeShare.isPending}
							onClick={(event) => {
								event.preventDefault();
								void leavePage();
							}}
						>
							{t("leaveSharedPage")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</SidebarPageSection>
	);
}
