"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import {
	sumAnalyticsTotals,
	TemplateAnalyticsDaily,
	TemplateAnalyticsPeriodPicker,
	TemplateAnalyticsStats,
	type TemplateAnalyticsPeriod,
	useCreatorTemplatesAnalytics,
} from "@/entities/template";
import type {
	TemplateAnalyticsTemplateTotals,
	TemplateAnalyticsTotals,
} from "@/entities/template/model/template.types";
import { useUser } from "@/features/auth";
import { formatVnd } from "@/shared/lib/currency";
import { formatCompactNumber, formatRating } from "@/shared/lib/locale-format";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

const PAGE_SIZE = 10;

type TotalsKey = keyof Pick<
	TemplateAnalyticsTotals,
	"views" | "uniqueViewers" | "uses" | "paidPurchases" | "grossRevenue" | "earnings"
>;

type SortKey = TotalsKey | "rating" | "likes";

type Column = {
	key: SortKey;
	hint?: "ratingHint" | "likesHint";
	value: (row: TemplateAnalyticsTemplateTotals) => number;
	format: (row: TemplateAnalyticsTemplateTotals, locale: string) => string;
};

const totalsColumn = (
	key: TotalsKey,
	format: (value: number, locale: string) => string,
): Column => ({
	key,
	value: (row) => row.totals[key],
	format: (row, locale) => format(row.totals[key], locale),
});

const COLUMNS: Column[] = [
	totalsColumn("views", formatCompactNumber),
	totalsColumn("uniqueViewers", formatCompactNumber),
	totalsColumn("uses", formatCompactNumber),
	totalsColumn("paidPurchases", formatCompactNumber),
	totalsColumn("grossRevenue", formatVnd),
	totalsColumn("earnings", formatVnd),
	{
		key: "rating",
		hint: "ratingHint",
		value: (row) => row.feedback?.ratingAverage ?? 0,
		format: (row, locale) =>
			row.feedback?.ratingAverage == null
				? "—"
				: `★ ${formatRating(row.feedback.ratingAverage, locale)} (${formatCompactNumber(row.feedback.ratingCount, locale)})`,
	},
	{
		key: "likes",
		hint: "likesHint",
		value: (row) => row.feedback?.likeCount ?? 0,
		format: (row, locale) =>
			formatCompactNumber(row.feedback?.likeCount ?? 0, locale),
	},
];

export function CreatorAnalyticsPage() {
	const t = useTranslations("creator.analytics");
	const locale = useLocale();
	const { user } = useUser();
	const [period, setPeriod] = useState<TemplateAnalyticsPeriod>("30d");
	const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
		key: "earnings",
		desc: true,
	});
	const [page, setPage] = useState(0);
	const query = useCreatorTemplatesAnalytics({ userId: user?.id, period });
	const items = query.data?.items ?? [];
	const totals = sumAnalyticsTotals(items);

	const sortColumn = COLUMNS.find((column) => column.key === sort.key) ?? COLUMNS[0];
	const rows = [...items].sort((a, b) => {
		const diff = sortColumn.value(a) - sortColumn.value(b);
		// Ties fall back to name so the order is stable between refetches.
		return (sort.desc ? -diff : diff) || a.name.localeCompare(b.name);
	});
	// shortcut: pages are sliced client-side because the totals and sorting need every
	// template; move paging to the API if a creator ever has thousands of templates.
	const pageCount = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1);
	// Clamp when a new period returns fewer templates.
	const currentPage = Math.min(page, pageCount - 1);
	const pageRows = rows.slice(
		currentPage * PAGE_SIZE,
		(currentPage + 1) * PAGE_SIZE,
	);

	return (
		<div className='flex flex-col gap-8'>
			<header className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
				<div className='flex min-w-0 flex-col gap-1'>
					<h1 className='text-2xl font-semibold tracking-tight'>{t("title")}</h1>
					<p className='text-sm text-muted-foreground'>
						{t("description")}
					</p>
				</div>
				<TemplateAnalyticsPeriodPicker
					value={period}
					onChange={(next) => {
						setPeriod(next);
						setPage(0);
					}}
				/>
			</header>

			{query.isError ? (
				<div
					role='alert'
					className='flex flex-col items-start gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between'
				>
					<p className='text-sm text-muted-foreground'>
						{t("loadFailed")}
					</p>
					<Button
						variant='outline'
						size='sm'
						onClick={() => query.refetch()}
					>
						{t("tryAgain")}
					</Button>
				</div>
			) : (
				<>
					<TemplateAnalyticsStats
						totals={totals}
						viewsCaption={t("fromGuests", {
							count: formatCompactNumber(totals.guestViews, locale),
						})}
						isLoading={query.isPending}
						isStale={query.isPlaceholderData}
					/>

					{/* No chart until there is a template to chart. */}
					{(query.isPending || items.length > 0) && (
						<TemplateAnalyticsDaily
							daily={query.data?.daily ?? []}
							isLoading={query.isPending}
						/>
					)}

					<section
						aria-labelledby='creator-analytics-table-title'
						className='flex flex-col gap-3'
					>
						<div className='flex flex-col gap-0.5'>
							<h2
								id='creator-analytics-table-title'
								className='text-base font-semibold'
							>
								{t("byTemplate")}
							</h2>
							<p className='text-xs text-muted-foreground'>
								{t("viewersNote")}
							</p>
						</div>

						<div className='overflow-x-auto rounded-xl border bg-card'>
							{query.isPending ? (
								<div className='flex flex-col gap-3 p-5'>
									<Skeleton className='h-5 w-1/2' />
									<Skeleton className='h-5 w-1/3' />
								</div>
							) : rows.length === 0 ? (
								<p className='px-5 py-10 text-center text-sm text-muted-foreground'>
									{t("empty")}
								</p>
							) : (
								<ComparisonTable
									rows={pageRows}
									sort={sort}
									onSort={(key) => {
										setSort((current) => ({
											key,
											desc: current.key === key ? !current.desc : true,
										}));
										// A new order starts from the top.
										setPage(0);
									}}
								/>
							)}
						</div>

						{pageCount > 1 && (
							<nav
								aria-label={t("pagination")}
								className='flex items-center justify-end gap-2'
							>
								<Button
									variant='outline'
									size='sm'
									disabled={currentPage === 0}
									onClick={() => setPage(currentPage - 1)}
								>
									<ChevronLeft className='size-3.5' />
									{t("previous")}
								</Button>
								<span className='px-1 text-xs tabular-nums text-muted-foreground'>
									{t("pageOf", { page: currentPage + 1, total: pageCount })}
								</span>
								<Button
									variant='outline'
									size='sm'
									disabled={currentPage >= pageCount - 1}
									onClick={() => setPage(currentPage + 1)}
								>
									{t("next")}
									<ChevronRight className='size-3.5' />
								</Button>
							</nav>
						)}
					</section>
				</>
			)}
		</div>
	);
}

function ComparisonTable({
	rows,
	sort,
	onSort,
}: {
	rows: TemplateAnalyticsTemplateTotals[];
	sort: { key: SortKey; desc: boolean };
	onSort: (key: SortKey) => void;
}) {
	const t = useTranslations("creator.analytics");
	const locale = useLocale();

	return (
		<table className='w-full min-w-[880px] text-sm'>
			<thead className='bg-muted/40 text-xs text-muted-foreground'>
				<tr>
					<th scope='col' className='px-4 py-2 text-left font-medium'>
						{t("template")}
					</th>
					{COLUMNS.map((column) => {
						const active = sort.key === column.key;
						const Arrow = sort.desc ? ArrowDown : ArrowUp;
						return (
							<th
								key={column.key}
								scope='col'
								aria-sort={
									active ? (sort.desc ? "descending" : "ascending") : "none"
								}
								className='px-4 py-2 text-right font-medium'
							>
								<button
									type='button'
									title={column.hint && t(column.hint)}
									onClick={() => onSort(column.key)}
									className={cn(
										"inline-flex items-center gap-1 whitespace-nowrap rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
										active && "text-foreground",
									)}
								>
									{t(`columns.${column.key}`)}
									<Arrow
										aria-hidden
										className={cn("size-3", !active && "invisible")}
									/>
								</button>
							</th>
						);
					})}
				</tr>
			</thead>
			<tbody className='divide-y'>
				{rows.map((row) => (
					<tr key={row.templateId} className='hover:bg-muted/50'>
						<th scope='row' className='w-full max-w-0 px-4 py-2.5 text-left font-medium'>
							<Link
								href={`/creator/templates/${row.templateId}?tab=analytics`}
								className='block truncate hover:underline'
							>
								{row.name}
							</Link>
						</th>
						{COLUMNS.map((column) => (
							<td
								key={column.key}
								className='px-4 py-2.5 text-right tabular-nums whitespace-nowrap'
							>
								{column.format(row, locale)}
							</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}
