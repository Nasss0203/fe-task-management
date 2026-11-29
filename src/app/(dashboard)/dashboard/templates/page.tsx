import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WorkspaceTemplateGalleryPage } from "@/widgets/workspace-template-gallery";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.templates");
	return {
		title: t("title"),
		description: t("description"),
	};
}

export default function DashboardTemplatesPage() {
	return <WorkspaceTemplateGalleryPage />;
}
