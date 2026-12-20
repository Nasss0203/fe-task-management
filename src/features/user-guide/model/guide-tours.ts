export type GuideTourArea = "sidebar" | "page";

export interface GuideTourStep {
	key: string;
	selector: string;
	kind: "info" | "press" | "fill";
	pressTarget?: string;
	optional?: boolean;
	whenRemoved?: "next" | "restart" | "finish";
}

export interface GuideTour {
	area: GuideTourArea;
	steps: readonly GuideTourStep[];
}

export const GUIDE_TOURS = {
	inviteWorkspace: {
		area: "sidebar",
		steps: [
			{
				key: "menu",
				selector: '[data-tour="workspace-menu"]',
				kind: "press",
			},
			{
				key: "invite",
				selector: '[data-tour="workspace-invite"]',
				kind: "press",
			},
			{
				key: "form",
				selector: '[data-tour="workspace-invite-dialog"]',
				kind: "fill",
				whenRemoved: "finish",
			},
		],
	},
	teamspace: {
		area: "sidebar",
		steps: [
			{
				key: "create",
				selector: '[data-tour="teamspace-header"]',
				kind: "info",
				pressTarget: "button:not([aria-haspopup])",
			},
			{
				key: "form",
				selector: '[data-tour="teamspace-create-dialog"]',
				kind: "press",
				optional: true,
				whenRemoved: "next",
			},
			{
				key: "options",
				selector: '[data-tour="teamspace-row"]',
				kind: "press",
				pressTarget: "[aria-haspopup=menu]",
				whenRemoved: "restart",
			},
			{
				key: "members",
				selector: '[data-tour="teamspace-members"]',
				kind: "press",
			},
			{
				key: "invite",
				selector: '[data-tour="teamspace-settings-dialog"]',
				kind: "fill",
				whenRemoved: "finish",
			},
		],
	},
	databaseViews: {
		area: "page",
		steps: [
			{
				key: "views",
				selector: '[data-tour="database-views"]',
				kind: "info",
			},
			{
				key: "add",
				selector: '[data-tour="database-add-view"]',
				kind: "info",
			},
			{
				key: "filter",
				selector: '[data-tour="database-filter"]',
				kind: "info",
			},
			{
				key: "sort",
				selector: '[data-tour="database-sort"]',
				kind: "info",
			},
		],
	},
	sharePage: {
		area: "page",
		steps: [
			{ key: "open", selector: '[data-tour="page-share"]', kind: "press" },
			{
				key: "access",
				selector: '[data-tour="page-share-access"]',
				kind: "info",
			},
			{
				key: "link",
				selector: '[data-tour="page-share-link"]',
				kind: "info",
			},
		],
	},
} as const satisfies Record<string, GuideTour>;

export type GuideTourId = keyof typeof GUIDE_TOURS;
