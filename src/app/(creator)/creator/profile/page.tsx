import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CreatorProfilePage } from "@/widgets/creator-profile";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.creatorProfile");
	return { title: t("title") };
}

export default function Page() {
	return <CreatorProfilePage />;
}
