import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CreatorTemplatesPage } from "@/widgets/creator-templates";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.creatorTemplates");
	return { title: t("title") };
}

export default function Page() {
	return <CreatorTemplatesPage />;
}
