"use client";

import { useLocale, useTranslations } from "next-intl";
import {
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

import { formatCompactNumber } from "@/shared/lib/locale-format";

import {
	formatAnalyticsDay,
	TEMPLATE_ANALYTICS_SERIES,
} from "../model/template-analytics-series";
import type { TemplateAnalyticsDailyPoint } from "../model/template.types";

export function TemplateAnalyticsDailyChart({
	daily,
}: {
	daily: TemplateAnalyticsDailyPoint[];
}) {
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
						tickFormatter={(value: string) => formatAnalyticsDay(value, locale)}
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
										{typeof label === "string"
											? formatAnalyticsDay(label, locale)
											: null}
									</p>
									{TEMPLATE_ANALYTICS_SERIES.map((series) => {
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
					{TEMPLATE_ANALYTICS_SERIES.map((series) => (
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
