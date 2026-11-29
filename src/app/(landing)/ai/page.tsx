import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AiPageContent } from "./ui/ai-page-content";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingAi");
	return { title: t("title"), description: t("description") };
}

export default function AiPage() {
	return <AiPageContent />;
}
