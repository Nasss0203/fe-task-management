"use client";

import { useTranslations } from "next-intl";
import { isAxiosError } from "axios";
import { ExternalLink, Link2, Settings } from "lucide-react";
import { useState } from "react";
import { buildPublicSiteUrl } from "@/entities/page-publication/lib/build-public-site-url";
import { getCurrentPagePublication } from "@/entities/page-publication/lib/get-current-page-publication";
import {
	usePublishPage,
	useRepublishPage,
	useUnpublishPage,
	useUpdatePageVisibility,
} from "@/entities/page-publication/model/page-publication.mutations";
import { usePagePublication, usePagePublications } from "@/entities/page-publication/model/page-publication.queries";
import { usePage } from "@/entities/page/model/page.queries";
import { usePlanLimitNotifier } from "@/features/workspace-billing";
import { getFriendlyApiErrorMessage } from "@/shared/lib/api-error-message";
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
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { PublicationSettingsDialog } from "./PublicationSettingsDialog";

function getErrorMessage(error: unknown, fallback: string): string {
	if (
		isAxiosError<{ message?: unknown }>(error) &&
		typeof error.response?.data?.message === "string"
	) {
		return error.response.data.message;
	}
	return getFriendlyApiErrorMessage(error, fallback);
}

export function PagePublishTab({ pageId }: { pageId: string }) {
	const t = useTranslations("publish");
	const pageQuery = usePage(pageId);
	const publicationsQuery = usePagePublications(pageId);
	const statusQuery = usePagePublication(pageQuery.data?.parent_page_id ? pageId : undefined);

	const publishPage = usePublishPage(pageId);
	const notifyPlanLimit = usePlanLimitNotifier(pageQuery.data?.workspace_id);
	const unpublishPage = useUnpublishPage(pageId);
	const republishPage = useRepublishPage(pageId);
	const updateVisibility = useUpdatePageVisibility(pageId);

	const [copied, setCopied] = useState(false);
	const [confirmUnpublish, setConfirmUnpublish] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [draftIncludeDescendants, setDraftIncludeDescendants] = useState<boolean | null>(null);
	const [formError, setFormError] = useState<string | null>(null);

	const page = pageQuery.data;
	const isRootPage = page ? page.parent_page_id === null : false;
	const publications = publicationsQuery.data ?? [];

	const currentPublication = getCurrentPagePublication({
		isRootPage,
		publicSubdomain: page?.public_subdomain,
		publications,
	});

	const isPublished = Boolean(
		currentPublication
			? currentPublication.published
			: (!isRootPage && statusQuery.data?.published),
	);

	const includeDescendants = isPublished && currentPublication
		? currentPublication.include_descendants
		: (draftIncludeDescendants ?? currentPublication?.include_descendants ?? true);

	const busy =
		publishPage.isPending ||
		unpublishPage.isPending ||
		republishPage.isPending ||
		updateVisibility.isPending;

	if (pageQuery.isPending || publicationsQuery.isPending || (!isRootPage && statusQuery.isPending)) {
		return (
			<div
				className='space-y-3 px-4 py-4'
				role='status'
				aria-label={t("loading")}
			>
				<Skeleton className='h-4 w-24' />
				<Skeleton className='h-10 w-full' />
				<Skeleton className='h-6 w-full' />
			</div>
		);
	}

	if (pageQuery.isError || publicationsQuery.isError || (!isRootPage && statusQuery.isError)) {
		return (
			<div className='space-y-3 px-4 py-4'>
				<p role='alert' className='text-xs text-destructive'>
					{t("loadFailed")}
				</p>
				<Button
					type='button'
					variant='outline'
					size='sm'
					onClick={() => {
						void pageQuery.refetch();
						void publicationsQuery.refetch();
						void statusQuery.refetch();
					}}
				>
					{t("retry")}
				</Button>
			</div>
		);
	}

	// Resolve target url
	const effectiveSubdomain =
		currentPublication?.subdomain || statusQuery.data?.subdomain || page?.public_subdomain || "";
	const effectivePath = currentPublication?.path || statusQuery.data?.path || "/";
	const publicUrl = effectiveSubdomain
		? buildPublicSiteUrl({
				subdomain: effectiveSubdomain,
				path: effectivePath,
			})
		: "";
	const domainUrl = effectiveSubdomain
		? buildPublicSiteUrl({ subdomain: effectiveSubdomain, path: "/" })
		: "";

	const displayUrl = domainUrl.replace(/^https?:\/\//, "");

	const handleCopy = async () => {
		if (!domainUrl) return;
		try {
			await navigator.clipboard.writeText(domainUrl);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard API failed fallback
		}
	};

	const handleViewSite = () => {
		if (publicUrl) {
			window.open(publicUrl, "_blank", "noopener,noreferrer");
		}
	};

	const handleToggleChild = async (checked: boolean) => {
		setFormError(null);
		try {
			await updateVisibility.mutateAsync(checked);
		} catch (error) {
			if (!notifyPlanLimit(error)) {
				setFormError(getErrorMessage(error, t("visibilityFailed")));
			}
		}
	};

	const handlePublishRoot = async () => {
		setFormError(null);
		try {
			if (currentPublication && !currentPublication.published) {
				await republishPage.mutateAsync(currentPublication.site_id);
			} else {
				await publishPage.mutateAsync({
					include_descendants: includeDescendants,
				});
			}
		} catch (error) {
			if (!notifyPlanLimit(error)) {
				setFormError(getErrorMessage(error, t("publishFailed")));
			}
		}
	};

	const handleUnpublish = async () => {
		if (!currentPublication) return;
		setFormError(null);
		try {
			await unpublishPage.mutateAsync(currentPublication.site_id);
			setConfirmUnpublish(false);
		} catch (error) {
			setFormError(getErrorMessage(error, t("unpublishFailed")));
		}
	};

	return (
		<div className='space-y-3 p-4 text-sm'>
			<div className='flex items-center justify-between gap-3'>
				<h3 className='text-[13px] font-medium text-foreground'>{t("publish")}</h3>
				<Button
					type='button'
					variant='ghost'
					size='sm'
					className='h-7 gap-[5px] px-2 text-[12.5px] font-normal text-muted-foreground hover:bg-accent hover:text-foreground'
					onClick={() => setSettingsOpen(true)}
				>
					<Settings className='size-[13px]' />
					{t("settings")}
				</Button>
			</div>

			{/* URL row */}
			<div className='space-y-1.5'>
				{!isPublished && isRootPage ? (
					<span className='text-xs font-medium text-muted-foreground'>{t("siteAddress")}</span>
				) : null}
				<div className='flex h-[34px] min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-muted/40 px-2.5 text-[12.5px]'>
					<span
						className='truncate text-foreground'
						data-testid='public-url'
						title={domainUrl}
					>
						{displayUrl || t("notConfigured")}
					</span>
					{domainUrl ? (
						<button
							type='button'
							className='shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-[13px]'
							aria-label={t("copyLink")}
							onClick={() => void handleCopy()}
						>
							{copied ? (
								<span className='text-xs font-medium text-foreground'>{t("copied")}</span>
							) : (
								<Link2 className='size-4' />
							)}
						</button>
					) : null}
				</div>
			</div>

			{/* Status */}
			{!isRootPage ? (
				<p className='flex items-center gap-1.5 text-[12.5px] text-muted-foreground'>
					<span className={isPublished ? 'size-[7px] rounded-full bg-success' : 'size-[7px] rounded-full bg-faint'} />
					{isPublished
						? t("isPublic")
						: t("isPrivate")}
				</p>
			) : null}

			{formError ? (
				<p role='alert' className='text-xs text-destructive'>
					{formError}
				</p>
			) : null}

			{/* Divider */}
			<div className='border-t border-border' />

			{/* Actions */}
			{!isPublished ? (
				<div className='flex justify-end'>
					<Button
						type='button'
						className='h-8 px-3 text-[13px] font-medium shadow-none'
						disabled={
							busy ||
							(isRootPage
								? !page?.public_subdomain
								: !statusQuery.data?.site_active || !effectiveSubdomain)
						}
						onClick={() => void (isRootPage ? handlePublishRoot() : handleToggleChild(true))}
					>
						{busy ? t("publishing") : t("publish")}
					</Button>
				</div>
			) : (
				<div className='flex items-center justify-end gap-2'>
					<Button
						type='button'
						variant='outline'
						className='h-8 border-input bg-background px-3 text-[13px] font-medium text-foreground shadow-none hover:bg-accent'
						disabled={busy}
						onClick={() => {
							if (isRootPage) {
								setConfirmUnpublish(true);
							} else {
								void handleToggleChild(false);
							}
						}}
					>
						{t("unpublish")}
					</Button>
					<Button
						type='button'
						className='h-8 px-3 text-[13px] font-medium shadow-none'
						onClick={handleViewSite}
					>
						<ExternalLink className='size-[13px]' />
						{t("viewSite")}
					</Button>
				</div>
			)}

			{/* Unpublish Confirmation Alert */}
			<AlertDialog open={confirmUnpublish} onOpenChange={setConfirmUnpublish}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("unpublishTitle")}</AlertDialogTitle>
						<AlertDialogDescription>
							{t("unpublishDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={busy}>{t("cancel")}</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={busy}
							onClick={(event) => {
								event.preventDefault();
								void handleUnpublish();
							}}
						>
							{t("unpublish")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<PublicationSettingsDialog
				open={settingsOpen}
				onOpenChange={setSettingsOpen}
				pageId={pageId}
				workspaceId={page?.workspace_id}
				publication={currentPublication}
				draftIncludeDescendants={includeDescendants}
				onDraftIncludeDescendantsChange={setDraftIncludeDescendants}
			/>
		</div>
	);
}
