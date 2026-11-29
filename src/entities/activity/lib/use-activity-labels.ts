import { useTranslations } from "next-intl";

import type { ActivityActor, ActivityItem } from "../model/activity.types";
import {
	getActivityActorName,
	getActivityPresentation,
	type ActivityPresentation,
} from "./activity-presentation";

export function useActivityLabels() {
	const t = useTranslations("activity");

	return {
		actorName: (actor?: ActivityActor | null) =>
			getActivityActorName(actor, t("system")),
		presentation: (activity: ActivityItem): ActivityPresentation => {
			const presentation = getActivityPresentation(activity);

			return {
				...presentation,
				text: t(`text.${presentation.textKey}`),
				subject: presentation.subjectKey
					? t(`subject.${presentation.subjectKey}`)
					: presentation.subject,
			};
		},
	};
}
