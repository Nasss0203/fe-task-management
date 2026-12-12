import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { WorkspaceInvitationPage } from "@/features/workspace-invite/ui/workspace-invitation-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.workspaceInvitation");
	return {
		title: t("title"),
	};
}

export default function WorkspaceInvitationRoute() {
	return (
		<Suspense fallback={null}>
			<WorkspaceInvitationPage />
		</Suspense>
	);
}
