import {
	ChartLine,
	LayoutDashboard,
	LayoutTemplate,
	type LucideIcon,
	UserRound,
} from "lucide-react";

export interface CreatorNavItem {
	id: "overview" | "templates" | "analytics" | "profile";
	title: string;
	href: string;
	icon: LucideIcon;
	/** Shown but not clickable until the feature ships. */
	comingSoon?: boolean;
}

export interface CreatorNavGroup {
	label?: string;
	items: CreatorNavItem[];
}

// Sales joins the nav once that feature exists.
export const CREATOR_NAV: CreatorNavGroup[] = [
	{
		items: [
			{ id: "overview", title: "Overview", href: "/creator", icon: LayoutDashboard },
			{
				id: "templates",
				title: "My templates",
				href: "/creator/templates",
				icon: LayoutTemplate,
			},
			{ id: "analytics", title: "Analytics", href: "/creator/analytics", icon: ChartLine },
			{ id: "profile", title: "Profile", href: "/creator/profile", icon: UserRound },
		],
	},
];

export function isCreatorNavActive(pathname: string, href: string) {
	return href === "/creator"
		? pathname === href
		: pathname === href || pathname.startsWith(`${href}/`);
}

export function getActiveCreatorNavItem(pathname: string) {
	return CREATOR_NAV.flatMap((group) => group.items).find((item) =>
		isCreatorNavActive(pathname, item.href),
	);
}
