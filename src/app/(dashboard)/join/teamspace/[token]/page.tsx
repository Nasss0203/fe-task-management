import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { JoinTeamspaceByLinkPage } from "@/features/teamspace/join-by-link/ui/join-teamspace-by-link-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.joinTeamspace");
	return {
		title: t("title"),
	};
}

export default function JoinTeamspaceRoute() {
	return <JoinTeamspaceByLinkPage />;
}
