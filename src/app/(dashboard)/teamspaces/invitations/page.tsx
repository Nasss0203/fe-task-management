import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TeamspaceInvitationsPage } from "@/widgets/teamspace-invitations";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.teamspaceInvitations");
	return {
		title: t("title"),
		description: t("description"),
	};
}

export default function TeamspaceInvitationsRoute() {
	return <TeamspaceInvitationsPage />;
}
