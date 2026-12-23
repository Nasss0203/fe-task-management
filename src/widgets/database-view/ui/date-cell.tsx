"use client";

import { useLocale, useTranslations } from "next-intl";
import { format, isValid, parseISO, startOfMonth } from "date-fns";
import { vi as viDateFns } from "date-fns/locale/vi";
import { vi as viDayPicker } from "react-day-picker/locale";
import { Switch } from "radix-ui";
import { useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";

import {
	browserTimeZone,
	hasTime,
	type DatabaseDateValue,
} from "@/entities/database/lib/date-value";
import { formatDatabaseDate } from "@/entities/database/ui/database-visuals";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

type DateValue = DatabaseDateValue;

type EmitOptions = { withTime?: boolean; startTime?: string; endTime?: string };

interface DateCellProps {
	name: string;
	value: unknown;
	interactive: boolean;
	disabled?: boolean;
	onChange: (value: DateValue | null) => void;
}

const DATE_KEY = "yyyy-MM-dd";
const DEFAULT_START_TIME = "09:00";
const DEFAULT_END_TIME = "10:00";

type ReadDate = {
	start?: Date;
	end?: Date;
	startTime?: string;
	endTime?: string;
	timeZone?: string;
};

function readDate(value: unknown): ReadDate {
	if (!value || typeof value !== "object" || !("start" in value)) return {};
	const { start, end, timeZone } = value as {
		start?: unknown;
		end?: unknown;
		timeZone?: unknown;
	};
	const parse = (raw: unknown) => {
		if (typeof raw !== "string") return undefined;
		const date = parseISO(raw.slice(0, 10));
		return isValid(date) ? date : undefined;
	};
	const timeOf = (raw: unknown) =>
		typeof raw === "string" && hasTime(raw) ? raw.slice(11, 16) : undefined;
	return {
		start: parse(start),
		end: parse(end),
		startTime: timeOf(start),
		endTime: timeOf(end),
		timeZone: typeof timeZone === "string" && timeZone ? timeZone : undefined,
	};
}

/** Tailwind styles for react-day-picker (no default stylesheet). */
const CALENDAR_CLASSES = {
	root: "relative w-full",
	months: "w-full",
	month: "w-full",
	month_caption: "flex h-8 items-center px-1",
	caption_label: "text-sm font-semibold",
	nav: "absolute right-0 top-0 flex h-8 items-center gap-0.5",
	button_previous:
		"flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40",
	button_next:
		"flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40",
	chevron: "size-4 fill-current",
	month_grid: "mt-1 w-full border-collapse",
	weekdays: "flex",
	weekday:
		"flex h-7 flex-1 items-center justify-center text-[11px] font-normal text-muted-foreground",
	week: "mt-0.5 flex",
	day: "flex flex-1 items-center justify-center p-0 text-sm",
	day_button:
		"flex size-8 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50",
	today: "font-semibold text-primary",
	outside: "text-muted-foreground/50",
	selected:
		"[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary",
	range_start: "rounded-l-md bg-primary/15",
	range_middle:
		"bg-primary/15 [&>button]:!bg-transparent [&>button]:!text-foreground [&>button]:hover:!bg-muted",
	range_end: "rounded-r-md bg-primary/15",
	hidden: "invisible",
};

export function DateCell({
	name,
	value,
	interactive,
	disabled,
	onChange,
}: DateCellProps) {
	const t = useTranslations("db.date");
	const locale = useLocale();
	const text = formatDatabaseDate(value, locale === "vi" ? "vi-VN" : "en-US");
	const { start, end, startTime, endTime, timeZone } = readDate(value);
	const [month, setMonth] = useState<Date>(() =>
		startOfMonth(start ?? new Date()),
	);
	const [rangeMode, setRangeMode] = useState(Boolean(end));
	const [timeMode, setTimeMode] = useState(Boolean(startTime));

	const formatCaption = (date: Date) =>
		format(date, locale === "vi" ? "'Tháng' M, yyyy" : "MMMM yyyy");

	if (!interactive) {
		return <span className='block truncate px-1.5 text-[13.5px]'>{text}</span>;
	}

	const emit = (nextStart?: Date, nextEnd?: Date, options: EmitOptions = {}) => {
		if (!nextStart) return onChange(null);
		const startKey = format(nextStart, DATE_KEY);
		const endKey = nextEnd ? format(nextEnd, DATE_KEY) : null;
		if (!(options.withTime ?? timeMode)) {
			return onChange(
				endKey && endKey > startKey
					? { start: startKey, end: endKey }
					: { start: startKey },
			);
		}
		const startAt = `${startKey}T${options.startTime ?? startTime ?? DEFAULT_START_TIME}`;
		const endAt = endKey
			? `${endKey}T${options.endTime ?? endTime ?? DEFAULT_END_TIME}`
			: null;
		onChange({
			start: startAt,
			...(endAt && endAt > startAt ? { end: endAt } : {}),
			timeZone: timeZone ?? browserTimeZone(),
		});
	};

	const timeBox = (time: string, label: string, onPick: (next: string) => void) => (
		<input
			type='time'
			aria-label={label}
			value={time}
			disabled={disabled}
			onChange={(event) => {
				if (event.target.value) onPick(event.target.value);
			}}
			className='h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50'
		/>
	);

	const dateBox = (date: Date | undefined, label: string) => (
		<div
			className={cn(
				"flex h-8 min-w-0 flex-1 items-center rounded-md border border-input bg-background px-2.5 text-[13px]",
				!date && "text-faint",
			)}
			aria-label={label}
		>
			<span className='truncate'>{date
					? format(date, locale === "vi" ? "d MMM, yyyy" : "MMM d, yyyy", {
							locale: locale === "vi" ? viDateFns : undefined,
						})
					: label}</span>
		</div>
	);

	return (
		<Popover
			onOpenChange={(open) => {
				if (!open) return;
				setMonth(startOfMonth(start ?? new Date()));
				setRangeMode(Boolean(end));
				setTimeMode(Boolean(startTime));
			}}
		>
			<PopoverTrigger asChild>
				<button
					type='button'
					aria-label={name}
					disabled={disabled}
					className='group/date flex h-8 w-full items-center rounded-sm px-1.5 text-left text-[13.5px] outline-none transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 data-[state=open]:bg-background data-[state=open]:ring-2 data-[state=open]:ring-ring data-[state=open]:ring-inset'
				>
					{text ? (
						<span className='truncate'>{text}</span>
					) : (
						<span className='text-faint opacity-0 group-hover/date:opacity-100 group-focus-visible/date:opacity-100'>
							{t("pick")}
						</span>
					)}
				</button>
			</PopoverTrigger>

			<PopoverContent align='start' className='w-[17.5rem] p-2'>
				<div className='flex gap-1.5'>
					{dateBox(start, rangeMode ? t("startDate") : t("date"))}
					{rangeMode && dateBox(end, t("endDate"))}
				</div>
				{timeMode && start && (
					<div className='mt-1.5 flex gap-1.5'>
						{timeBox(startTime ?? DEFAULT_START_TIME, t("startTime"), (next) =>
							emit(start, rangeMode ? end : undefined, { startTime: next }),
						)}
						{rangeMode &&
							end &&
							timeBox(endTime ?? DEFAULT_END_TIME, t("endTime"), (next) =>
								emit(start, end, { endTime: next }),
							)}
					</div>
				)}

				<div className='relative mt-2'>
					<button
						type='button'
						onClick={() => setMonth(startOfMonth(new Date()))}
						className='absolute right-[3.75rem] top-0 z-10 h-8 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground'
					>
						{t("today")}
					</button>
					{rangeMode ? (
						<DayPicker
							mode='range'
							locale={locale === "vi" ? viDayPicker : undefined}
							selected={{ from: start, to: end } satisfies DateRange}
							onSelect={(range) => emit(range?.from, range?.to)}
							month={month}
							onMonthChange={setMonth}
							weekStartsOn={1}
							showOutsideDays
							disabled={disabled}
							classNames={CALENDAR_CLASSES}
							formatters={{ formatCaption }}
						/>
					) : (
						<DayPicker
							mode='single'
							locale={locale === "vi" ? viDayPicker : undefined}
							selected={start}
							onSelect={(date) => emit(date)}
							month={month}
							onMonthChange={setMonth}
							weekStartsOn={1}
							showOutsideDays
							disabled={disabled}
							classNames={CALENDAR_CLASSES}
							formatters={{ formatCaption }}
						/>
					)}
				</div>

				<div className='mt-2 border-t border-border pt-1'>
					<label className='flex h-[30px] items-center justify-between rounded-md px-2 text-[13.5px] hover:bg-accent'>
						{t("endDate")}
						<Switch.Root
							checked={rangeMode}
							disabled={disabled || !start}
							onCheckedChange={(checked) => {
								setRangeMode(checked);
								// Turning the range off keeps only the start day.
								if (!checked) emit(start);
							}}
							className='relative h-5 w-9 shrink-0 rounded-full bg-muted-foreground/30 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 data-[state=checked]:bg-ring'
						>
							<Switch.Thumb className='block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.125rem]' />
						</Switch.Root>
					</label>

					<label className='flex h-[30px] items-center justify-between rounded-md px-2 text-[13.5px] hover:bg-accent'>
						{t("includeTime")}
						<Switch.Root
							checked={timeMode}
							disabled={disabled || !start}
							onCheckedChange={(checked) => {
								setTimeMode(checked);
								emit(start, rangeMode ? end : undefined, { withTime: checked });
							}}
							className='relative h-5 w-9 shrink-0 rounded-full bg-muted-foreground/30 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 data-[state=checked]:bg-ring'
						>
							<Switch.Thumb className='block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.125rem]' />
						</Switch.Root>
					</label>

					{text && (
						<button
							type='button'
							disabled={disabled}
							onClick={() => {
								setRangeMode(false);
								onChange(null);
							}}
							className='flex h-[30px] w-full items-center rounded-md px-2 text-[13.5px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50'
						>
							{t("clear")}
						</button>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}
