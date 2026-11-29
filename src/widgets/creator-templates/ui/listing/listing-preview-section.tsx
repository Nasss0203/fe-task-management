"use client";

import { useTranslations } from "next-intl";
import { ImageIcon, MousePointerClick } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";

import {
	useTemplateVersionThumbnail,
	type PageTemplate,
	type TemplateVersion,
} from "@/entities/template";
import { Skeleton } from "@/shared/ui/skeleton";

import type { ListingFormValues } from "../../model/listing-form";
import { ListingPaidDemoSettings } from "./listing-paid-demo-settings";
import { ListingSection, OptionCard } from "./listing-primitives";

interface ListingPreviewSectionProps {
	template: PageTemplate;
	publishedVersions: TemplateVersion[];
	/** The version currently sold on the marketplace, if any. */
	officialVersionId?: string | null;
	disabled?: boolean;
}

export function ListingPreviewSection({
	template,
	publishedVersions,
	officialVersionId,
	disabled,
}: ListingPreviewSectionProps) {
	const t = useTranslations("creator.listing");
	const { control, setValue, formState } = useFormContext<ListingFormValues>();
	const [previewMode, offerType, demoMode, demoVersionId] = useWatch({
		control,
		name: ["preview_mode", "offer_type", "demo_mode", "demo_version_id"],
	});
	// Visitors of a paid listing with a separate demo see that demo's screenshot.
	const isSeparateDemo =
		previewMode === "INTERACTIVE" &&
		offerType === "PAID" &&
		demoMode === "SEPARATE";
	const imageVersionId = isSeparateDemo
		? demoVersionId || undefined
		: (officialVersionId ?? publishedVersions[0]?.id);

	return (
		<ListingSection
			id='listing-preview'
			title={t("preview")}
			description={t("previewText")}
		>
			<div className='grid gap-3 sm:grid-cols-2'>
				<OptionCard
					name='preview_mode'
					value='IMAGE'
					checked={previewMode === "IMAGE"}
					onChange={() =>
						setValue("preview_mode", "IMAGE", {
							shouldDirty: true,
							shouldValidate: formState.isSubmitted,
						})
					}
					title={t("screenshot")}
					description={t("screenshotText")}
					icon={<ImageIcon className='size-4' />}
					disabled={disabled}
				/>
				<OptionCard
					name='preview_mode'
					value='INTERACTIVE'
					checked={previewMode === "INTERACTIVE"}
					onChange={() =>
						setValue("preview_mode", "INTERACTIVE", {
							shouldDirty: true,
							shouldValidate: formState.isSubmitted,
						})
					}
					title={t("liveDemo")}
					description={t("liveDemoText")}
					icon={<MousePointerClick className='size-4' />}
					disabled={disabled}
				/>
			</div>

			{previewMode === "INTERACTIVE" && offerType === "FREE" && (
				<p className='rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground'>
					{t("liveDemoNote")}
				</p>
			)}

			{previewMode === "INTERACTIVE" && offerType === "PAID" && (
				<ListingPaidDemoSettings
					template={template}
					publishedVersions={publishedVersions}
					officialVersionId={officialVersionId}
					disabled={disabled}
				/>
			)}

			<ThumbnailPreview
				templateId={template.id}
				versionId={imageVersionId}
				fromDemo={isSeparateDemo}
			/>
		</ListingSection>
	);
}

function ThumbnailPreview({
	templateId,
	versionId,
	fromDemo,
}: {
	templateId: string;
	versionId?: string;
	fromDemo: boolean;
}) {
	const t = useTranslations("creator.listing");
	const { data: thumbnail, isPending, isError } = useTemplateVersionThumbnail(
		templateId,
		versionId,
	);

	return (
		<div className='flex flex-col gap-2'>
			<div className='overflow-hidden rounded-lg border bg-muted/40'>
				{!versionId || isError ? (
					<div className='flex aspect-video items-center justify-center px-6 text-center text-sm text-muted-foreground'>
						{versionId
							? t("screenshotPending")
							: fromDemo
								? t("screenshotChoose")
								: t("screenshotLater")}
					</div>
				) : isPending ? (
					<Skeleton className='aspect-video w-full rounded-none' />
				) : (
					// eslint-disable-next-line @next/next/no-img-element -- signed URL from the API
					<img
						src={thumbnail.url}
						alt={t("screenshotAlt")}
						className='aspect-video w-full object-cover object-top'
					/>
				)}
			</div>
			<p className='text-xs text-muted-foreground'>
				{fromDemo ? t("generatedFromDemo") : t("generatedFromRelease")}
			</p>
		</div>
	);
}
