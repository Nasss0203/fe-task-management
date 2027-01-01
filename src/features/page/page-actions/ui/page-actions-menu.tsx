"use client";

import {
	ArrowDownUp,
	ExternalLink,
	History,
	Link2,
	Sheet,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";

import { useMovePageToTrash } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { MovePageDialog } from "@/features/page/move-page/ui/move-page-dialog";
import { MovePageMenu } from "@/features/page/move-page/ui/move-page-menu";
import type { TeamspaceOption } from "@/features/page/move-page/ui/move-page-picker";
import { FavoritePageMenuItem } from "@/features/page/favorite-page/ui/favorite-page-menu-item";
import { LockPageMenuItem } from "@/features/page/lock-page/ui/lock-page-menu-item";
import { RenamePageDialog } from "@/features/page/rename-page/ui/rename-page-dialog";
import { RenamePageMenu } from "@/features/page/rename-page/ui/rename-page-menu";
import { SaveAsTemplateMenuItem } from "@/features/page/save-as-template/ui/save-as-template-menu-item";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { DuplicatePageMenuItem } from "../../duplicate-page/ui/duplicate-page-menu-item";
import { ExportPageMarkdownMenuItem } from "../../export-page-markdown/ui/export-page-markdown-menu-item";
import {
	ImportPageMarkdownMenuItem,
	useImportPageMarkdown,
} from "../../import-page-markdown/ui/import-page-markdown-menu-item";

interface PageActionsMenuProps {
	page: Page;
	pages?: Page[];
	children: ReactNode;
	teamspaces?: TeamspaceOption[];

	onMoveToTrash?: (page: Page) => void;
	onImportCsv?: (page: Page) => void;
	onOpenActivity?: () => void;
}

function ImportExportMenu({ children }: { children: ReactNode }) {
	const t = useTranslations("pageActions");

	if (useIsMobile()) return children;

	return (
		<DropdownMenuSub>
			<DropdownMenuSubTrigger>
				<ArrowDownUp className="size-[15px]" />
				{t("importExport")}
			</DropdownMenuSubTrigger>

			<DropdownMenuSubContent sideOffset={4} alignOffset={-4} className="w-52">
				{children}
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}

export function PageActionsMenu({
	page,
	pages,
	children,
	teamspaces,
	onMoveToTrash,
	onImportCsv,
	onOpenActivity,
}: PageActionsMenuProps) {
	const t = useTranslations("pageActions");
	const [open, setOpen] = useState(false);
	const [renameOpen, setRenameOpen] = useState(false);
	const [moveOpen, setMoveOpen] = useState(false);
	const openPendingDialog = useRef<(() => void) | null>(null);
	const defaultMoveToTrash = useMovePageToTrash();
	const markdownImport = useImportPageMarkdown({
		page,
		onImported: () => {
			setOpen(false);
		},
	});

	/**
	 * Copy URL Page.
	 */
	const handleCopyLink = async () => {
		const url = `${window.location.origin}/page/${page.id}`;

		await navigator.clipboard.writeText(url);

		setOpen(false);
	};

	/**
	 * Mở Page ở tab mới.
	 */
	const handleOpenInNewTab = () => {
		window.open(`/page/${page.id}`, "_blank", "noopener,noreferrer");

		setOpen(false);
	};

	const handleTrashAction = () => {
		if (onMoveToTrash) {
			onMoveToTrash(page);
		} else {
			defaultMoveToTrash.mutate({
				pageId: page.id,
				workspaceId: page.workspace_id,
			});
		}
		setOpen(false);
	};

	return (
		<>
			<DropdownMenu open={open} onOpenChange={setOpen}>
				<DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>

				{markdownImport.fileInput}

				<DropdownMenuContent
					side="right"
					align="start"
					sideOffset={4}
					className="w-64"
					onCloseAutoFocus={() => {
						openPendingDialog.current?.();
						openPendingDialog.current = null;
					}}
				>
					{/* Favorite */}
					<FavoritePageMenuItem page={page} />

					{/* Copy Link */}
					<DropdownMenuItem
						onSelect={() => {
							void handleCopyLink();
						}}
					>
						<Link2 className="size-[15px]" />
						{t("copyLink")}
					</DropdownMenuItem>

					{/* New Tab */}
					<DropdownMenuItem onSelect={handleOpenInNewTab}>
						<ExternalLink className="size-[15px]" />
						{t("openInNewTab")}
					</DropdownMenuItem>

					{onOpenActivity && (
						<DropdownMenuItem
							onSelect={() => {
								setOpen(false);
								onOpenActivity();
							}}
						>
							<History className="size-[15px]" />
							{t("activity")}
						</DropdownMenuItem>
					)}

					<DropdownMenuSeparator />

					{/* Duplicate */}
					<DuplicatePageMenuItem
						page={page}
						onDuplicated={() => {
							setOpen(false);
						}}
					/>

					{/* Rename */}
					{!page.isLocked && (
						<RenamePageMenu
							page={page}
							onOpenDialog={() => {
								openPendingDialog.current = () => setRenameOpen(true);
							}}
							onRenamed={() => {
								setOpen(false);
							}}
						/>
					)}

					<LockPageMenuItem
						page={page}
						onDone={() => {
							setOpen(false);
						}}
					/>

					{/* Move */}
					{pages && teamspaces && (
						<MovePageMenu
							page={page}
							pages={pages}
							teamspaces={teamspaces}
							onOpenDialog={() => {
								openPendingDialog.current = () => setMoveOpen(true);
							}}
							onMoved={() => {
								setOpen(false);
							}}
						/>
					)}

					{/* Save as template */}
					<SaveAsTemplateMenuItem
						page={page}
						onSaved={() => {
							setOpen(false);
						}}
					/>

					<ImportExportMenu>
						<ExportPageMarkdownMenuItem
							page={page}
							onExported={() => {
								setOpen(false);
							}}
						/>

						<ImportPageMarkdownMenuItem
							isImporting={markdownImport.isImporting}
							onPick={markdownImport.openPicker}
						/>

						{onImportCsv && (
							<DropdownMenuItem
								onSelect={() => {
									setOpen(false);
									onImportCsv(page);
								}}
							>
								<Sheet className='size-[15px]' />
								{t("importCsv")}
							</DropdownMenuItem>
						)}
					</ImportExportMenu>

					<DropdownMenuSeparator />

					{/* Trash */}
					<DropdownMenuItem
						className="text-destructive focus:text-destructive"
						onSelect={handleTrashAction}
					>
						<Trash2 className="size-[15px]" />
						{t("moveToTrash")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<RenamePageDialog
				page={page}
				open={renameOpen}
				onOpenChange={setRenameOpen}
			/>

			{pages && teamspaces && (
				<MovePageDialog
					page={page}
					pages={pages}
					teamspaces={teamspaces}
					open={moveOpen}
					onOpenChange={setMoveOpen}
				/>
			)}
		</>
	);
}
