"use client";

import { useTranslations } from "next-intl";
import { PublicTemplateGallery } from "@/widgets/landing/templates";

import { WorkspaceTemplatesHeader } from "./workspace-templates-header";

/**
 * Workspace view of the marketplace: the same public gallery as /templates,
 * linking to the in-workspace buyer detail. Creator tools live in Creator Studio.
 */
export function WorkspaceTemplateGalleryPage() {
	const t = useTranslations("marketplace.header");
	return (
		<div className='mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 sm:px-6 lg:px-8'>
			<WorkspaceTemplatesHeader description={t("description")} />

			<PublicTemplateGallery
				detailHref={(templateId) => `/dashboard/templates/${templateId}`}
			/>
		</div>
	);
}
