import {
	AlignLeft,
	AtSign,
	CalendarDays,
	CircleChevronDown,
	CircleDot,
	Clock,
	Hash,
	History,
	Link2,
	ListChecks,
	Paperclip,
	Phone,
	SquareCheck,
	Type,
	UserPen,
	Users,
	type LucideIcon,
} from "lucide-react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { hasTime } from "@/entities/database/lib/date-value";
import { cn } from "@/shared/lib/utils";

const PROPERTY_ICONS: Record<string, LucideIcon> = {
	TITLE: Type,
	TEXT: AlignLeft,
	NUMBER: Hash,
	SELECT: CircleChevronDown,
	MULTI_SELECT: ListChecks,
	STATUS: CircleDot,
	DATE: CalendarDays,
	CHECKBOX: SquareCheck,
	PERSON: Users,
	URL: Link2,
	EMAIL: AtSign,
	PHONE: Phone,
	FILE: Paperclip,
	CREATED_TIME: Clock,
	UPDATED_TIME: History,
	CREATED_BY: UserPen,
};

export function PropertyIcon({
	type,
	className,
}: {
	type: string;
	className?: string;
}) {
	const Icon = PROPERTY_ICONS[type.toUpperCase()] ?? AlignLeft;

	return <Icon className={cn("size-4 shrink-0", className)} />;
}

/** Default column width per type; views without a stored width use this. */
export function getDefaultColumnWidth(type: string): number {
	switch (type.toUpperCase()) {
		case "TITLE":
			return 280;
		case "CHECKBOX":
			return 110;
		case "NUMBER":
			return 140;
		case "DATE":
			return 170;
		default:
			return 200;
	}
}

/** Option colors are snapshot data, using the same CSS color contract as Workspace. */
export function PropertyOptionBadge({
	name,
	color,
	className,
}: {
	name: string;
	color?: string | null;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"inline-flex h-[22px] max-w-full items-center gap-1.5 rounded-full border border-input px-2 text-xs leading-4 text-secondary-foreground",
				className,
			)}
		>
			<span
				aria-hidden
				className='size-[7px] shrink-0 rounded-full bg-faint'
				style={color ? { backgroundColor: color } : undefined}
			/>
			<span className='truncate'>{name}</span>
		</span>
	);
}

export function DatabaseTableSurface({
	children,
	className,
	tableClassName,
	tableStyle,
}: {
	children: ReactNode;
	className?: string;
	tableClassName?: string;
	tableStyle?: CSSProperties;
}) {
	return (
		<div
			className={cn(
				"w-full min-w-0 max-w-full overflow-x-auto",
				className,
			)}
		>
			<table
				className={cn(
					"min-w-max table-fixed border-collapse text-[13.5px]",
					tableClassName,
				)}
				style={tableStyle}
			>
				{children}
			</table>
		</div>
	);
}
export function DatabaseHeaderCell({
	className,
	...props
}: ComponentProps<"th">) {
	return (
		<th
			{...props}
			className={cn(
				"h-[34px] min-w-[100px] border-b border-r border-border px-2 text-left last:border-r-0 text-[12.5px] font-normal text-muted-foreground",
				className,
			)}
		/>
	);
}
export function DatabaseValueCell({
	className,
	...props
}: ComponentProps<"td">) {
	return (
		<td
			{...props}
			className={cn(
				"h-[38px] min-w-[100px] border-b border-r border-border px-1 align-middle last:border-r-0",
				className,
			)}
		/>
	);
}

/** Formats a DATE row value ({ start, end? }) for display, e.g. "Oct 18, 2026". */
export function formatDatabaseDate(value: unknown, locale = "en-US"): string {
	if (!value || typeof value !== "object" || !("start" in value)) return "";
	const { start, end } = value as { start?: unknown; end?: unknown };
	const format = (raw: unknown, withDay = true) => {
		if (typeof raw !== "string" || !raw) return "";
		// Date-only strings are parsed as UTC; pin to local midnight to avoid off-by-one.
		const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
		if (Number.isNaN(date.getTime())) return raw;
		const day = date.toLocaleDateString(locale, {
			month: "short",
			day: "numeric",
			year: "numeric",
		});
		if (!hasTime(raw)) return day;
		const time = date.toLocaleTimeString(locale, {
			hour: "numeric",
			minute: "2-digit",
		});
		return withDay ? `${day} ${time}` : time;
	};
	const sameDay =
		typeof start === "string" &&
		typeof end === "string" &&
		hasTime(start) &&
		hasTime(end) &&
		start.slice(0, 10) === end.slice(0, 10);
	const startText = format(start);
	const endText = format(end, !sameDay);
	return endText ? `${startText} → ${endText}` : startText;
}

export function formatDatabaseValue(value: unknown, locale = "en-US"): string {
	if (value === null || value === undefined) return "";
	if (typeof value === "string" || typeof value === "number")
		return String(value);
	if (typeof value === "boolean") return value ? "✓" : "";
	if (typeof value === "object" && "start" in value)
		return formatDatabaseDate(value, locale);
	return JSON.stringify(value);
}
