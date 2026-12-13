import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { isUserGuideEnabled } from "@/features/user-guide/model/user-guide-flag";
import { UserGuidePage } from "@/widgets/user-guide";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("userGuide");
	return {
		title: `${t("title")} — Taskmanly`,
		description: t("description"),
	};
}

export default function DashboardGuidePage() {
	if (!isUserGuideEnabled()) notFound();

	return <UserGuidePage />;
}
