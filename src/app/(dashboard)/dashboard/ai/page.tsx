import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AiChatHome } from "@/widgets/ai-chat";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("metadata.askAi");
	return {
		title: t("title"),
		description: t("description"),
	};
}

export default function DashboardAiPage() {
	return <AiChatHome />;
}
