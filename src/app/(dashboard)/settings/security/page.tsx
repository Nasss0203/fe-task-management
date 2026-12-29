import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityPage } from "@/features/workspace-settings/ui/SecurityPage";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("settings.profile");
	return {
		title: `${t("security")} — Taskmanly`,
		description: t("securityDescription"),
	};
}

export default function SettingsSecurityPage() {
	return <SecurityPage />;
}
