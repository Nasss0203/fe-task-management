"use client";

import { ChevronRight, Database, FileText, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useState } from "react";

import type { PageTreeBase, PageTreeNode } from "../lib/build-page-tree";

// Nhánh nào người dùng đã mở / đóng; giữ qua lần tải lại như Notion
const EXPANDED_STORAGE_KEY = "taskmanly:page-tree-expanded";

function readExpanded(): Record<string, boolean> {
	try {
		return JSON.parse(localStorage.getItem(EXPANDED_STORAGE_KEY) ?? "{}");
	} catch {
		return {};
	}
}

function saveExpanded(pageId: string, expanded: boolean) {
	try {
		localStorage.setItem(
			EXPANDED_STORAGE_KEY,
			JSON.stringify({ ...readExpanded(), [pageId]: expanded }),
		);
	} catch {
		// Không lưu được (chế độ riêng tư...) thì chỉ nhớ trong phiên
	}
}

function containsPage<T extends PageTreeBase>(
	nodes: PageTreeNode<T>[],
	pageId: string,
): boolean {
	return nodes.some(
		(node) => node.id === pageId || containsPage(node.children, pageId),
	);
}

interface PageTreeProps<T extends PageTreeBase> {
	pages: PageTreeNode<T>[];

	activePageId?: string;

	onOpenPage: (page: PageTreeNode<T>) => void;

	onPrefetchPage?: (page: PageTreeNode<T>) => void;

	onCreateChild?: (page: PageTreeNode<T>) => void;

	/**
	 * Render action riêng của Page.
	 *
	 * Ví dụ:
	 * PageActionsMenu
	 */
	renderActions?: (page: PageTreeNode<T>) => ReactNode;

	depth?: number;
}

export function PageTree<T extends PageTreeBase>({
	pages,
	activePageId,
	onOpenPage,
	onPrefetchPage,
	onCreateChild,
	renderActions,
	depth = 0,
}: PageTreeProps<T>) {
	return (
		<div className='space-y-0.5'>
			{pages.map((page) => (
				<PageTreeItem<T>
					key={page.id}
					page={page}
					activePageId={activePageId}
					onOpenPage={onOpenPage}
					onPrefetchPage={onPrefetchPage}
					onCreateChild={onCreateChild}
					renderActions={renderActions}
					depth={depth}
				/>
			))}
		</div>
	);
}

interface PageTreeItemProps<T extends PageTreeBase> {
	page: PageTreeNode<T>;

	activePageId?: string;

	onOpenPage: (page: PageTreeNode<T>) => void;

	onPrefetchPage?: (page: PageTreeNode<T>) => void;

	onCreateChild?: (page: PageTreeNode<T>) => void;

	renderActions?: (page: PageTreeNode<T>) => ReactNode;

	depth?: number;
}

function PageTreeItem<T extends PageTreeBase>({
	page,
	activePageId,
	onOpenPage,
	onPrefetchPage,
	onCreateChild,
	renderActions,
	depth = 0,
}: PageTreeItemProps<T>) {
	const t = useTranslations("pageTree");
	const tCommon = useTranslations("common");
	const hasChildren = page.children.length > 0;

	const containsActive = Boolean(
		activePageId && containsPage(page.children, activePageId),
	);

	// Mặc định đóng; nhánh chứa page đang mở thì tự mở
	const [stored, setStored] = useState<boolean | undefined>(
		() => readExpanded()[page.id],
	);
	const [lastActivePageId, setLastActivePageId] = useState(activePageId);

	// Chuyển sang page nằm trong nhánh này thì mở ra, kể cả khi trước đó đã đóng
	if (lastActivePageId !== activePageId) {
		setLastActivePageId(activePageId);
		if (containsActive) setStored(true);
	}

	const expanded = stored ?? containsActive;

	const isActive = page.id === activePageId;

	const isDatabase = page.kind === "database";

	const rowSizeClass =
		depth === 0
			? "h-8 text-sm"
			: depth === 1
				? "h-7 text-[13px]"
				: "h-7 text-xs";

	const iconSizeClass =
		depth === 0 ? "size-4" : depth === 1 ? "size-3.5" : "size-3";

	const iconButtonSizeClass = depth === 0 ? "size-6" : "size-5";

	const actionButtonSizeClass = depth === 0 ? "size-6" : "size-5";

	const actionIconSizeClass = depth === 0 ? "size-3.5" : "size-3";

	const pageIconTextClass =
		depth === 0 ? "text-sm" : depth === 1 ? "text-[13px]" : "text-xs";

	return (
		<div>
			{/* Page row */}
			<div
				className={[
					"group/page flex items-center rounded-md",
					rowSizeClass,

					"hover:bg-sidebar-accent/60",

					isActive
						? "bg-sidebar-accent text-sidebar-accent-foreground"
						: "",
				].join(" ")}
			>
				{/* Page Icon / Chevron */}
				<button
					type='button'
					aria-label={
						hasChildren
							? expanded
								? t("collapse")
								: t("expand")
							: t("icon")
					}
					className={[
						"group/icon relative flex shrink-0 items-center justify-center rounded-sm",

						iconButtonSizeClass,

						hasChildren
							? "cursor-pointer hover:bg-sidebar-accent-foreground/10"
							: "cursor-default",
					].join(" ")}
					onClick={(event) => {
						event.stopPropagation();

						if (!hasChildren) {
							return;
						}

						setStored(!expanded);
						saveExpanded(page.id, !expanded);
					}}
				>
					{/* Page Icon */}
					<span
						className={[
							"flex items-center justify-center",

							hasChildren ? "group-hover/icon:hidden" : "",
						].join(" ")}
					>
						{page.icon ? (
							<span className={pageIconTextClass}>
								{page.icon}
							</span>
						) : isDatabase ? (
							<Database className={iconSizeClass} />
						) : (
							<FileText className={iconSizeClass} />
						)}
					</span>

					{/* Hover icon -> Chevron */}
					{hasChildren && (
						<ChevronRight
							className={[
								iconSizeClass,

								"absolute hidden",

								"group-hover/icon:block",

								"transition-transform duration-150",

								expanded ? "rotate-90" : "",
							].join(" ")}
						/>
					)}
				</button>

				{/* Page Title */}
				<button
					type='button'
					className='flex min-w-0 flex-1 items-center overflow-hidden text-left'
					onPointerEnter={() => {
						onPrefetchPage?.(page);
					}}
					onClick={() => {
						onOpenPage(page);
					}}
				>
					<span className='min-w-0 truncate'>
						{page.title || tCommon("untitled")}
					</span>
				</button>

				{/* Right Actions */}
				<div
					className={[
						"mr-1 flex shrink-0 items-center gap-0.5",
						"md:pointer-events-none md:opacity-0",
						"md:group-hover/page:pointer-events-auto",
						"md:group-hover/page:opacity-100",
						"transition-opacity duration-100",
					].join(" ")}
				>
					{/* Create Child */}
					{onCreateChild && !isDatabase && (
						<button
							type='button'
							aria-label={t("createChild")}
							className={[
								"flex shrink-0 items-center justify-center rounded-sm",

								"text-muted-foreground",

								"hover:bg-sidebar-accent-foreground/10",

								"hover:text-sidebar-foreground",

								actionButtonSizeClass,
							].join(" ")}
							onClick={(event) => {
								event.stopPropagation();

								setStored(true);
								saveExpanded(page.id, true);
								onCreateChild(page);
							}}
						>
							<Plus className={actionIconSizeClass} />
						</button>
					)}

					{/* Page Actions Menu */}
					{renderActions?.(page)}
				</div>
			</div>

			{/* Children */}
			{expanded && hasChildren && (
				<div className='ml-4'>
					<PageTree<T>
						pages={page.children}
						activePageId={activePageId}
						onOpenPage={onOpenPage}
						onPrefetchPage={onPrefetchPage}
						onCreateChild={onCreateChild}
						renderActions={renderActions}
						depth={depth + 1}
					/>
				</div>
			)}
		</div>
	);
}
