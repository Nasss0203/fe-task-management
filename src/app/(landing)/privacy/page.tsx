import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/widgets/landing/ui/legal-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingPrivacy");
	return { title: t("title"), description: t("description") };
}

export default function PrivacyPage() {
	return <LegalPage document='privacy' />;
}
