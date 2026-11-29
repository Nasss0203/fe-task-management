import {
	ArrowRightLeft,
	Blocks,
	Columns3,
	FilePen,
	FilePlus,
	History,
	ListPlus,
	PenLine,
	RotateCcw,
	Table2,
	Trash2,
} from "lucide-react";

import type {
	ActivityActor,
	ActivityItem,
	ActivityTarget,
} from "../model/activity.types";

const ACTIVITY_TEXT = {
	pageCreated: "created the page",
	pageMoved: "moved the page",
	pagePreset: "applied a page preset",
	pageEdited: "edited the page",
	pageTrashed: "moved the page to trash",
	pageRestored: "restored the page",
	blockRestored: "restored a block",
	blockAdded: "added a block",
	blockEdited: "edited a block",
	blockDeleted: "deleted a block",
	blocksReordered: "reordered blocks",
	databaseCreated: "created a database",
	databaseRenamed: "renamed a database",
	propertyAddedNamed: "added property",
	propertyAdded: "added a property",
	optionAdded: "added an option to a property",
	optionUpdated: "edited an option of a property",
	optionDeleted: "removed an option from a property",
	propertyEdited: "edited a property",
	propertyDeleted: "deleted a property",
	rowAdded: "added",
	rowAddedUnnamed: "added a row",
	rowEdited: "edited",
	rowEditedUnnamed: "edited a row",
	rowDeleted: "deleted a row",
	rowParentChanged: "changed the parent of",
	rowParentChangedUnnamed: "changed the parent of a row",
	rowMoved: "moved",
	rowMovedUnnamed: "moved a row",
	madeChange: "made a change",
} as const;

export type ActivityTextKey = keyof typeof ACTIVITY_TEXT;

export type ActivitySubjectKey = "deletedRow" | "untitled";

export interface ActivityPresentation {
	icon: typeof History;
	text: string;
	textKey: ActivityTextKey;
	subject?: string;
	subjectKey?: ActivitySubjectKey;
}

export interface ActivityValueChange {
	propertyName: string;
	propertyType: string | null;
	cleared: boolean;
	value: unknown;
	options: ActivityTarget["options"];
	people: string[];
}

function present(
	icon: typeof History,
	textKey: ActivityTextKey,
	subject?: Pick<ActivityPresentation, "subject" | "subjectKey">,
): ActivityPresentation {
	return { icon, text: ACTIVITY_TEXT[textKey], textKey, ...subject };
}

function rowSubject(
	activity: ActivityItem,
): Pick<ActivityPresentation, "subject" | "subjectKey"> | undefined {
	const target = activity.target;
	if (!target) return undefined;
	if (target.rowTitle === null)
		return { subject: "a deleted row", subjectKey: "deletedRow" };
	const title = target.rowTitle.trim();
	return title ? { subject: title } : { subject: "Untitled", subjectKey: "untitled" };
}

function rowPresentation(
	icon: typeof History,
	textKey: "rowAdded" | "rowEdited" | "rowParentChanged" | "rowMoved",
	activity: ActivityItem,
): ActivityPresentation {
	const subject = rowSubject(activity);
	return subject
		? present(icon, textKey, subject)
		: present(icon, `${textKey}Unnamed`);
}

export function getActivityValueChange(
	activity: ActivityItem,
): ActivityValueChange | null {
	const target = activity.target;
	if (activity.action !== "DATABASE_ROW_UPDATED" || !target?.propertyName)
		return null;

	return {
		propertyName: target.propertyName,
		propertyType: target.propertyType,
		cleared: activity.metadata?.kind === "CLEARED",
		value: activity.newValue ?? null,
		options: target.options,
		people: target.people.map((person) => person.username || "Unknown user"),
	};
}

const OPTION_TEXT_KEYS: Record<string, ActivityTextKey> = {
	OPTION_ADDED: "optionAdded",
	OPTION_UPDATED: "optionUpdated",
	OPTION_DELETED: "optionDeleted",
};

export function getActivityActorName(
	actor?: ActivityActor | null,
	fallback = "System",
): string {
	return actor?.username?.trim() || actor?.email?.trim() || fallback;
}

export function getActivityPresentation(
	activity: ActivityItem,
): ActivityPresentation {
	const kind =
		typeof activity.metadata?.kind === "string" ? activity.metadata.kind : null;

	switch (activity.action) {
		case "PAGE_CREATED":
			return present(FilePlus, "pageCreated");
		case "PAGE_UPDATED":
			if (kind === "MOVED") return present(ArrowRightLeft, "pageMoved");
			if (kind === "PRESET") return present(FilePen, "pagePreset");
			return present(FilePen, "pageEdited");
		case "PAGE_DELETED":
			return present(Trash2, "pageTrashed");
		case "PAGE_RESTORED":
			return present(RotateCcw, "pageRestored");
		case "PAGE_BLOCK_CREATED":
			return present(Blocks, kind === "RESTORED" ? "blockRestored" : "blockAdded");
		case "PAGE_BLOCK_UPDATED":
			return present(PenLine, "blockEdited");
		case "PAGE_BLOCK_DELETED":
			return present(Trash2, "blockDeleted");
		case "PAGE_BLOCK_REORDERED":
			return present(ArrowRightLeft, "blocksReordered");
		case "DATABASE_CREATED":
			return present(Table2, "databaseCreated");
		case "DATABASE_RENAMED":
			return present(Table2, "databaseRenamed");
		case "DATABASE_PROPERTY_ADDED":
			return activity.target?.propertyName
				? present(Columns3, "propertyAddedNamed", {
						subject: activity.target.propertyName,
					})
				: present(Columns3, "propertyAdded");
		case "DATABASE_PROPERTY_UPDATED":
			return present(
				Columns3,
				(kind && OPTION_TEXT_KEYS[kind]) || "propertyEdited",
			);
		case "DATABASE_PROPERTY_DELETED":
			return present(Columns3, "propertyDeleted");
		case "DATABASE_ROW_CREATED":
			return rowPresentation(ListPlus, "rowAdded", activity);
		case "DATABASE_ROW_UPDATED":
			return rowPresentation(PenLine, "rowEdited", activity);
		case "DATABASE_ROW_DELETED":
			return present(Trash2, "rowDeleted");
		case "DATABASE_ROW_MOVED":
			return kind === "PARENT_CHANGED"
				? rowPresentation(ArrowRightLeft, "rowParentChanged", activity)
				: rowPresentation(ArrowRightLeft, "rowMoved", activity);
		default:
			return present(History, "madeChange");
	}
}

export interface ActivityDayGroup {
	label: string;
	day: Date;
	relativeDay?: "today" | "yesterday";
	items: ActivityItem[];
}

function dayKey(date: Date): string {
	return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function groupActivitiesByDay(
	items: ActivityItem[],
	now: Date = new Date(),
): ActivityDayGroup[] {
	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);

	const groups = new Map<string, ActivityDayGroup>();

	for (const item of items) {
		const date = new Date(item.createdAt);
		const key = dayKey(date);
		let group = groups.get(key);

		if (!group) {
			const relativeDay =
				key === dayKey(now)
					? "today"
					: key === dayKey(yesterday)
						? "yesterday"
						: undefined;
			const label =
				relativeDay === "today"
					? "Today"
					: relativeDay === "yesterday"
						? "Yesterday"
						: date.toLocaleDateString("en-US", {
								month: "short",
								day: "numeric",
								year: "numeric",
							});
			group = { label, day: date, relativeDay, items: [] };
			groups.set(key, group);
		}

		group.items.push(item);
	}

	return [...groups.values()];
}
