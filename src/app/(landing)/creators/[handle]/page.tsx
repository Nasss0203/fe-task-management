import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PublicCreatorPage } from "@/widgets/landing/templates";

interface PageProps {
	params: Promise<{ handle: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.landingCreator");
	return { title: t("title"), description: t("description") };
}

export default async function Page({ params }: PageProps) {
	const { handle } = await params;
	return <PublicCreatorPage handle={decodeURIComponent(handle)} />;
}
