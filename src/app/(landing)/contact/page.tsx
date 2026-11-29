import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TemplatesFaqSection } from "@/widgets/landing/templates";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingContact");
	return { title: t("title"), description: t("description") };
}

export default function ContactPage() {
	return (
		<>
			<TemplatesFaqSection headingLevel='h1' />
		</>
	);
}
