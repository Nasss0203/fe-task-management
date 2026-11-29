import {
	TemplatesFaqSection,
	TemplatesSection,
} from "@/widgets/landing/templates";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingTemplates");
	return { title: t("title"), description: t("description") };
}

export default function TemplatesPage() {
	return (
		<>
			<TemplatesSection />
			<TemplatesFaqSection />
		</>
	);
}
