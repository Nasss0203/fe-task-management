import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PublicTemplateDetailPage } from "@/widgets/landing/templates";

interface PageProps {
	params: Promise<{ templateId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingTemplateDetail");
	return { title: t("title"), description: t("description") };
}

export default async function Page({ params }: PageProps) {
	const { templateId } = await params;
	return <PublicTemplateDetailPage templateId={templateId} />;
}
