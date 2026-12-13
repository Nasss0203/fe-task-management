import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { GUIDE_TOPICS } from "@/features/user-guide/model/guide-topics";
import { isUserGuideEnabled } from "@/features/user-guide/model/user-guide-flag";
import { UserGuideTopicPage } from "@/widgets/user-guide";

interface GuideTopicRouteProps {
	params: Promise<{ topicId: string }>;
}

async function getTopicId({ params }: GuideTopicRouteProps) {
	const { topicId } = await params;
	const topic = GUIDE_TOPICS.find((item) => item.id === topicId);
	if (!topic || !isUserGuideEnabled()) notFound();

	return topic.id;
}

export async function generateMetadata(
	props: GuideTopicRouteProps,
): Promise<Metadata> {
	const topicId = await getTopicId(props);
	const t = await getTranslations("userGuide");
	return { title: `${t(`topics.${topicId}.title`)} — Taskmanly` };
}

export default async function DashboardGuideTopicPage(
	props: GuideTopicRouteProps,
) {
	return <UserGuideTopicPage topicId={await getTopicId(props)} />;
}
