"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useId } from "react";

import { formatVnd } from "@/shared/lib/currency";
import { Skeleton } from "@/shared/ui/skeleton";

import {
	formatAnalyticsDay,
	TEMPLATE_ANALYTICS_SERIES,
} from "../model/template-analytics-series";
import type { TemplateAnalyticsDailyPoint } from "../model/template.types";

const TemplateAnalyticsDailyChart = dynamic(
	() =>
		import("./template-analytics-daily-chart").then(
			(module) => module.TemplateAnalyticsDailyChart,
		),
	{ loading: () => <Skeleton className='h-60 w-full' /> },
);

/** Views/uses line chart with a legend and a table view of every day. */
export function TemplateAnalyticsDaily({
	daily,
	isLoading,
}: {
	daily: TemplateAnalyticsDailyPoint[];
	isLoading: boolean;
}) {
	const t = useTranslations("templateAnalytics");
	const titleId = useId();

	return (
		<section
			aria-labelledby={titleId}
			className='flex flex-col gap-4 rounded-xl border bg-card p-5'
		>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<h2 id={titleId} className='text-sm font-semibold'>
					{t("perDay")}
				</h2>
				<ul className='flex items-center gap-4 text-xs text-muted-foreground'>
					{TEMPLATE_ANALYTICS_SERIES.map((series) => (
						<li key={series.key} className='flex items-center gap-1.5'>
							<span
								aria-hidden
								className='h-0.5 w-3 rounded-full'
								style={{ backgroundColor: series.color }}
							/>
							{t(series.key)}
						</li>
					))}
				</ul>
			</div>

			{isLoading ? (
				<Skeleton className='h-60 w-full' />
			) : (
				<TemplateAnalyticsDailyChart daily={daily} />
			)}

			<details className='group text-sm'>
				<summary className='w-fit cursor-pointer text-xs text-muted-foreground hover:text-foreground'>
					{t("showTable")}
				</summary>
				<DailyTable daily={daily} />
			</details>
		</section>
	);
}

function DailyTable({ daily }: { daily: TemplateAnalyticsDailyPoint[] }) {
	const t = useTranslations("templateAnalytics");
	const locale = useLocale();
	return (
		<div className='mt-3 max-h-72 overflow-auto rounded-lg border'>
			<table className='w-full text-sm'>
				<thead className='sticky top-0 bg-muted text-xs text-muted-foreground'>
					<tr>
						<th className='px-3 py-2 text-left font-medium'>{t("date")}</th>
						<th className='px-3 py-2 text-right font-medium'>{t("views")}</th>
						<th className='px-3 py-2 text-right font-medium'>{t("uses")}</th>
						<th className='px-3 py-2 text-right font-medium'>{t("purchases")}</th>
						<th className='px-3 py-2 text-right font-medium'>{t("gross")}</th>
						<th className='px-3 py-2 text-right font-medium'>{t("earnings")}</th>
					</tr>
				</thead>
				<tbody className='divide-y'>
					{/* Newest first: the recent days are what people look up. */}
					{[...daily].reverse().map((point) => (
						<tr key={point.date}>
							<td className='px-3 py-1.5'>{formatAnalyticsDay(point.date, locale)}</td>
							<td className='px-3 py-1.5 text-right tabular-nums'>
								{point.views}
							</td>
							<td className='px-3 py-1.5 text-right tabular-nums'>
								{point.uses}
							</td>
							<td className='px-3 py-1.5 text-right tabular-nums'>
								{point.paidPurchases}
							</td>
							<td className='px-3 py-1.5 text-right tabular-nums'>
								{formatVnd(point.grossRevenue, locale)}
							</td>
							<td className='px-3 py-1.5 text-right tabular-nums'>
								{formatVnd(point.earnings, locale)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
