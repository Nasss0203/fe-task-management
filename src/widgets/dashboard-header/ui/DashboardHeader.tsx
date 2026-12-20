import { MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { usePageViewers } from "@/entities/page/model/page-presence";
import { useUser } from "@/features/auth/model/use-user";
import { usePage } from "@/entities/page/model/page.queries";
import { FavoritePageButton } from "@/features/page/favorite-page/ui/favorite-page-button";
import { PageActionsMenu } from "@/features/page/page-actions/ui/page-actions-menu";
import { PageActivityButton } from "@/features/page-activity/ui/page-activity-button";
import { PageEditedPopover } from "@/features/page-activity/ui/page-edited-popover";
import ShareButton from "@/features/page-share/ui/ShareButton";
import { useFormatRelativeTime } from "@/shared/lib/format-relative-time";
import { Button } from "@/shared/ui/button";
import { usePageCsvImport } from "@/widgets/database-view/ui/database-view-import-dialog";

import { PageViewerAvatars } from "./page-viewer-avatars";

interface DashboardHeaderProps {
	pageId?: string;
}

function DashboardHeader({ pageId }: DashboardHeaderProps) {
	const t = useTranslations("sidebar");
	const formatRelativeTime = useFormatRelativeTime();
	const { data: page } = usePage(pageId);
	const { user } = useUser();
	const viewers = usePageViewers(pageId, user?.id);
	const [activityOpen, setActivityOpen] = useState(false);
	const csvImport = usePageCsvImport("current_page");

	if (!pageId) return null;

	const editedAt = formatRelativeTime(page?.updatedAt);

	return (
		<header className='flex items-center gap-1.5 text-sm'>
			{editedAt && page && (
				<PageEditedPopover
					workspaceId={page.workspace_id}
					pageId={pageId}
					editedAt={editedAt}
					onOpenActivity={() => setActivityOpen(true)}
				/>
			)}

			<PageViewerAvatars viewers={viewers} />
			<ShareButton pageId={pageId} />

			{page && (
				<>
					<PageActivityButton
						workspaceId={page.workspace_id}
						pageId={pageId}
						open={activityOpen}
						onOpenChange={setActivityOpen}
					/>

					<FavoritePageButton page={page} />

					<PageActionsMenu
						page={page}
						onImportCsv={csvImport.openFor}
						onOpenActivity={() => setActivityOpen(true)}
					>
						<Button
							variant='ghost'
							size='icon'
							className='h-7 w-7'
							aria-label={t("morePageActions")}
						>
							<MoreHorizontal className='size-4' />
						</Button>
					</PageActionsMenu>

					{csvImport.dialog}
				</>
			)}
		</header>
	);
}

export default DashboardHeader;
