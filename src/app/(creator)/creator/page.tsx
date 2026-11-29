import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CreatorOverviewPage } from "@/widgets/creator-overview";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.creator");
	return { title: t("title") };
}

export default function Page() {
	return <CreatorOverviewPage />;
}
