import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WorkspaceTemplateLibraryPage } from "@/widgets/workspace-template-gallery";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.templateLibrary");
	return {
		title: t("title"),
		description: t("description"),
	};
}

export default function DashboardTemplateLibraryPage() {
	return <WorkspaceTemplateLibraryPage />;
}
