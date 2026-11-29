"use client";

import { parseISO } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import {
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import { formatVnd } from "@/shared/lib/currency";
import { formatCompactNumber, toIntlLocale } from "@/shared/lib/locale-format";
import { Skeleton } from "@/shared/ui/skeleton";

import type { TemplateAnalyticsDailyPoint } from "../model/template.types";

const SERIES = [
	{ key: "views", color: "var(--chart-1)" },
	{ key: "uses", color: "var(--chart-2)" },
] as const;

const dayLabel = (date: string, locale: string) =>
	parseISO(date).toLocaleDateString(toIntlLocale(locale), {
		month: "short",
		day: "numeric",
	});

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
					{SERIES.map((series) => (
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
				<DailyChart daily={daily} />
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

function DailyChart({ daily }: { daily: TemplateAnalyticsDailyPoint[] }) {
	const t = useTranslations("templateAnalytics");
	const locale = useLocale();
	return (
		<div className='h-60 w-full'>
			<ResponsiveContainer width='100%' height='100%'>
				<LineChart
					data={daily}
					margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
					accessibilityLayer
				>
					<CartesianGrid
						vertical={false}
						stroke='var(--border)'
						strokeWidth={1}
					/>
					<XAxis
						dataKey='date'
						tickFormatter={(value: string) => dayLabel(value, locale)}
						tickLine={false}
						axisLine={false}
						minTickGap={24}
						tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
					/>
					<YAxis
						allowDecimals={false}
						tickFormatter={(value: number) =>
							formatCompactNumber(value, locale)
						}
						tickLine={false}
						axisLine={false}
						width={48}
						tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
					/>
					<Tooltip
						cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
						content={({ active, payload, label }) =>
							active && payload?.length ? (
								<div className='rounded-lg border bg-popover px-3 py-2 text-xs shadow-md'>
									<p className='mb-1 text-muted-foreground'>
										{typeof label === "string" ? dayLabel(label, locale) : null}
									</p>
									{SERIES.map((series) => {
										const point = payload[0]
											.payload as TemplateAnalyticsDailyPoint;
										return (
											<p key={series.key} className='flex items-center gap-2'>
												<span
													aria-hidden
													className='h-0.5 w-3 rounded-full'
													style={{ backgroundColor: series.color }}
												/>
												<span className='font-semibold text-foreground tabular-nums'>
													{point[series.key]}
												</span>
												<span className='text-muted-foreground'>
													{t(series.key)}
												</span>
											</p>
										);
									})}
								</div>
							) : null
						}
					/>
					{SERIES.map((series) => (
						<Line
							key={series.key}
							type='linear'
							dataKey={series.key}
							name={t(series.key)}
							stroke={series.color}
							strokeWidth={2}
							strokeLinecap='round'
							strokeLinejoin='round'
							dot={false}
							activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
							isAnimationActive={false}
						/>
					))}
				</LineChart>
			</ResponsiveContainer>
		</div>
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
							<td className='px-3 py-1.5'>{dayLabel(point.date, locale)}</td>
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
