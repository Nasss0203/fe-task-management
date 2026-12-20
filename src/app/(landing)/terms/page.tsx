import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/widgets/landing/ui/legal-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingTerms");
	return { title: t("title"), description: t("description") };
}

export default function TermsPage() {
	return <LegalPage document='terms' />;
}
