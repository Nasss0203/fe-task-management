import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PricingPageContent } from "./ui/pricing-page-content";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingPricing");
	return { title: t("title"), description: t("description") };
}

export default function PricingPage() {
	return <PricingPageContent />;
}
