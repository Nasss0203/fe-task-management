"use client";

import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	SEO_DESCRIPTION_MAX_LENGTH,
	SEO_TITLE_MAX_LENGTH,
	type PagePublication,
} from "@/entities/page-publication/model/page-publication.types";
import { useUpdatePublicationSettings } from "@/entities/page-publication/model/page-publication.mutations";
import { getFriendlyApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PublicationThemeSection } from "./PublicationThemeSection";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

type PublicationSettingsDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	pageId: string;
	workspaceId?: string;
	publication: PagePublication | null;
	draftIncludeDescendants: boolean;
	onDraftIncludeDescendantsChange: (value: boolean) => void;
};

type SettingsSwitchProps = {
	checked: boolean;
	disabled?: boolean;
	label: string;
	onCheckedChange: (checked: boolean) => void;
};

function SettingsSwitch({ checked, disabled, label, onCheckedChange }: SettingsSwitchProps) {
	return (
		<button
			type='button'
			role='switch'
			aria-checked={checked}
			aria-label={label}
			disabled={disabled}
			className='group relative h-5 w-9 shrink-0 rounded-full bg-muted transition-colors aria-checked:bg-primary disabled:cursor-not-allowed disabled:opacity-60'
			onClick={() => onCheckedChange(!checked)}
		>
			<span className='absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-4' />
		</button>
	);
}

export function PublicationSettingsDialog({
	open,
	onOpenChange,
	pageId,
	workspaceId,
	publication,
	draftIncludeDescendants,
	onDraftIncludeDescendantsChange,
}: PublicationSettingsDialogProps) {
	const t = useTranslations("publishSettings");
	const updateIncludeDescendants = useUpdatePublicationSettings(pageId);
	const updateAllowUpdates = useUpdatePublicationSettings(pageId);
	const updateSeoText = useUpdatePublicationSettings(pageId);
	const updateSearchIndexing = useUpdatePublicationSettings(pageId);

	const savedSeoTitle = publication?.seo?.title ?? "";
	const savedSeoDescription = publication?.seo?.description ?? "";
	const searchIndexing = publication?.seo?.indexing ?? false;
	const [seoTitle, setSeoTitle] = useState(savedSeoTitle);
	const [seoDescription, setSeoDescription] = useState(savedSeoDescription);
	const seoTextChanged =
		seoTitle.trim() !== savedSeoTitle || seoDescription.trim() !== savedSeoDescription;

	const includeDescendants = publication?.include_descendants ?? draftIncludeDescendants;
	const allowUpdates = publication?.allow_updates ?? false;

	const showError = (error: unknown, fallback: string) => {
		toast.error(getFriendlyApiErrorMessage(error, fallback));
	};

	const handleIncludeDescendantsChange = async (checked: boolean) => {
		if (!publication) {
			onDraftIncludeDescendantsChange(checked);
			return;
		}

		try {
			await updateIncludeDescendants.mutateAsync({
				siteId: publication.site_id,
				payload: { include_descendants: checked },
			});
		} catch (error) {
			showError(error, t("subpagesFailed"));
		}
	};

	const handleAllowUpdatesChange = async (checked: boolean) => {
		if (!publication) return;

		try {
			await updateAllowUpdates.mutateAsync({
				siteId: publication.site_id,
				payload: { allow_updates: checked },
			});
		} catch (error) {
			showError(error, t("permissionsFailed"));
		}
	};

	const handleSeoTextSave = async () => {
		if (!publication) return;

		try {
			await updateSeoText.mutateAsync({
				siteId: publication.site_id,
				payload: {
					seo_title: seoTitle.trim() || null,
					seo_description: seoDescription.trim() || null,
				},
			});
			toast.success(t("seoSaved"));
		} catch (error) {
			showError(error, t("seoFailed"));
		}
	};

	const handleSearchIndexingChange = async (checked: boolean) => {
		if (!publication) return;

		try {
			await updateSearchIndexing.mutateAsync({
				siteId: publication.site_id,
				payload: { search_indexing: checked },
			});
		} catch (error) {
			showError(error, t("indexingFailed"));
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='gap-0 border-border bg-popover p-0 text-foreground sm:max-w-md'>
				<DialogHeader className='border-b border-border px-5 py-4'>
					<DialogTitle className='text-base'>{t("title")}</DialogTitle>
					<DialogDescription className='sr-only'>
						{t("description")}
					</DialogDescription>
				</DialogHeader>

				<div className='max-h-[70vh] space-y-6 overflow-y-auto px-5 py-5'>
					<section className='space-y-3' aria-labelledby='publication-content-heading'>
						<h3 id='publication-content-heading' className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>
							{t("content")}
						</h3>
						<div className='flex items-start justify-between gap-6'>
							<div className='space-y-1'>
								<p className='text-sm font-medium'>{t("includeSubpages")}</p>
								<p className='text-xs leading-5 text-muted-foreground'>
									{t("includeSubpagesDescription")}
								</p>
							</div>
							<div className='flex min-h-5 items-center gap-2'>
								{updateIncludeDescendants.isPending ? <LoaderCircle className='size-4 animate-spin text-muted-foreground' aria-label={t("savingIncludeSubpages")} /> : null}
								<SettingsSwitch
									label={t("includeSubpages")}
									checked={includeDescendants}
									disabled={updateIncludeDescendants.isPending}
									onCheckedChange={(checked) => void handleIncludeDescendantsChange(checked)}
								/>
							</div>
						</div>
					</section>

					<section className='space-y-3' aria-labelledby='publication-permissions-heading'>
						<h3 id='publication-permissions-heading' className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>
							{t("permissions")}
						</h3>
						<div className='flex items-start justify-between gap-6'>
							<div className='space-y-1'>
								<p className='text-sm font-medium'>{t("allowUpdates")}</p>
								<p className='text-xs leading-5 text-muted-foreground'>
									{t("allowUpdatesDescription")}
								</p>
							</div>
							<div className='flex min-h-5 items-center gap-2'>
								{updateAllowUpdates.isPending ? <LoaderCircle className='size-4 animate-spin text-muted-foreground' aria-label={t("savingAllowUpdates")} /> : null}
								<SettingsSwitch
									label={t("allowUpdates")}
									checked={allowUpdates}
									disabled={!publication || updateAllowUpdates.isPending}
									onCheckedChange={(checked) => void handleAllowUpdatesChange(checked)}
								/>
							</div>
						</div>
					</section>

					<section className='space-y-3' aria-labelledby='publication-seo-heading'>
						<h3 id='publication-seo-heading' className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>
							{t("seo")}
						</h3>
						<div className='space-y-1.5'>
							<div className='flex items-center justify-between'>
								<label htmlFor='publication-seo-title' className='text-sm font-medium'>
									{t("siteTitle")}
								</label>
								<span className='text-xs text-muted-foreground'>
									{seoTitle.length}/{SEO_TITLE_MAX_LENGTH}
								</span>
							</div>
							<Input
								id='publication-seo-title'
								value={seoTitle}
								maxLength={SEO_TITLE_MAX_LENGTH}
								disabled={!publication}
								placeholder={t("siteTitleHint")}
								onChange={(event) => setSeoTitle(event.target.value)}
							/>
						</div>
						<div className='space-y-1.5'>
							<div className='flex items-center justify-between'>
								<label htmlFor='publication-seo-description' className='text-sm font-medium'>
									{t("siteDescription")}
								</label>
								<span className='text-xs text-muted-foreground'>
									{seoDescription.length}/{SEO_DESCRIPTION_MAX_LENGTH}
								</span>
							</div>
							<textarea
								id='publication-seo-description'
								className='w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'
								value={seoDescription}
								maxLength={SEO_DESCRIPTION_MAX_LENGTH}
								disabled={!publication}
								rows={3}
								placeholder={t("siteDescriptionHint")}
								onChange={(event) => setSeoDescription(event.target.value)}
							/>
						</div>
						<div className='flex justify-end'>
							<Button
								type='button'
								size='sm'
								disabled={!publication || !seoTextChanged || updateSeoText.isPending}
								onClick={() => void handleSeoTextSave()}
							>
								{updateSeoText.isPending ? t("saving") : t("save")}
							</Button>
						</div>
						<div className='flex items-start justify-between gap-6'>
							<div className='space-y-1'>
								<p className='text-sm font-medium'>{t("indexing")}</p>
								<p className='text-xs leading-5 text-muted-foreground'>
									{t("indexingDescription")}
								</p>
							</div>
							<div className='flex min-h-5 items-center gap-2'>
								{updateSearchIndexing.isPending ? <LoaderCircle className='size-4 animate-spin text-muted-foreground' aria-label={t("savingIndexing")} /> : null}
								<SettingsSwitch
									label={t("indexing")}
									checked={searchIndexing}
									disabled={!publication || updateSearchIndexing.isPending}
									onCheckedChange={(checked) => void handleSearchIndexingChange(checked)}
								/>
							</div>
						</div>
					</section>

					<PublicationThemeSection
						pageId={pageId}
						workspaceId={workspaceId}
						publication={publication}
					/>
				</div>

				<DialogFooter className='border-t border-border px-5 py-4'>
					<Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
						{t("done")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
