import type { GuideTourId } from "./guide-tours";

export const GUIDE_GROUPS = [
	"start",
	"ai",
	"collaborate",
	"database",
	"pages",
	"creator",
] as const;

export type GuideGroup = (typeof GUIDE_GROUPS)[number];

export interface GuideTopic {
	id: string;
	group: GuideGroup;
	stepCount: number;
	tourId?: GuideTourId;
	hasNotice?: boolean;
}

export const GUIDE_TOPICS = [
	{ id: "createPage", group: "start", stepCount: 4 },
	{ id: "createDatabase", group: "start", stepCount: 4 },
	{ id: "changePassword", group: "start", stepCount: 4 },
	{
		id: "inviteWorkspace",
		group: "collaborate",
		stepCount: 4,
		tourId: "inviteWorkspace",
	},
	{ id: "teamspace", group: "collaborate", stepCount: 4, tourId: "teamspace" },
	{ id: "sharePage", group: "collaborate", stepCount: 4, tourId: "sharePage" },
	{ id: "comment", group: "collaborate", stepCount: 3 },
	{ id: "inbox", group: "collaborate", stepCount: 3 },
	{ id: "activity", group: "collaborate", stepCount: 2 },
	{
		id: "databaseViews",
		group: "database",
		stepCount: 4,
		tourId: "databaseViews",
	},
	{ id: "subtasks", group: "database", stepCount: 3 },
	{ id: "importExport", group: "database", stepCount: 3 },
	{ id: "template", group: "pages", stepCount: 3 },
	{ id: "favorites", group: "pages", stepCount: 2 },
	{ id: "trash", group: "pages", stepCount: 3 },
	{ id: "lockPage", group: "pages", stepCount: 3 },
	{ id: "publishSite", group: "pages", stepCount: 3 },
	{ id: "askAi", group: "ai", stepCount: 4, hasNotice: true },
	{ id: "createTemplate", group: "creator", stepCount: 4 },
	{ id: "publishTemplate", group: "creator", stepCount: 5 },
	{ id: "creatorProfile", group: "creator", stepCount: 4 },
] as const satisfies readonly GuideTopic[];

export type GuideTopicId = (typeof GUIDE_TOPICS)[number]["id"];
