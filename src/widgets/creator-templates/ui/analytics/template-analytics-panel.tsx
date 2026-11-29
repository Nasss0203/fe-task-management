"use client";

import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
	EMPTY_ANALYTICS_TOTALS,
	TemplateAnalyticsDaily,
	TemplateAnalyticsPeriodPicker,
	TemplateAnalyticsStats,
	type TemplateAnalyticsPeriod,
	useCreatorTemplateAnalytics,
} from "@/entities/template";
import type { TemplateAnalyticsSale } from "@/entities/template/model/template.types";
import { TemplateReviewsSection } from "@/features/template-feedback";
import { formatVnd } from "@/shared/lib/currency";
import { formatCompactNumber, toIntlLocale } from "@/shared/lib/locale-format";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

const SALES_LIMIT = 100;

export function TemplateAnalyticsPanel({ templateId }: { templateId: string }) {
	const t = useTranslations("creator.analytics");
	const locale = useLocale();
	const [period, setPeriod] = useState<TemplateAnalyticsPeriod>("30d");
	const query = useCreatorTemplateAnalytics({ templateId, period });
	const totals = query.data?.totals ?? EMPTY_ANALYTICS_TOTALS;
	const daily = query.data?.daily ?? [];
	const versions = query.data?.versions ?? [];
	const sales = query.data?.sales ?? [];
	// The API answers 404 for templates you did not create (e.g. a teammate's).
	const isNotOwner =
		axios.isAxiosError(query.error) && query.error.response?.status === 404;

	return (
		<section aria-label={t("templateAnalytics")} className='flex flex-col gap-6'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
				<p className='text-xs text-muted-foreground'>
					{t("panelNote")}
				</p>
				<TemplateAnalyticsPeriodPicker value={period} onChange={setPeriod} />
			</div>

			{isNotOwner ? (
				<p className='rounded-xl border bg-card p-5 text-sm text-muted-foreground'>
					{t("notOwner")}
				</p>
			) : query.isError ? (
				<div
					role='alert'
					className='flex flex-col items-start gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between'
				>
					<p className='text-sm text-muted-foreground'>
						{t("loadFailed")}
					</p>
					<Button variant='outline' size='sm' onClick={() => query.refetch()}>
						{t("tryAgain")}
					</Button>
				</div>
			) : (
				<>
					<TemplateAnalyticsStats
						totals={totals}
						viewsCaption={t("viewersCaption", {
							signedIn: formatCompactNumber(totals.uniqueViewers, locale),
							guests: formatCompactNumber(totals.guestViews, locale),
						})}
						isLoading={query.isPending}
						isStale={query.isPlaceholderData}
					/>

					<TemplateAnalyticsDaily daily={daily} isLoading={query.isPending} />

					<section
						aria-labelledby='template-versions-title'
						className='flex flex-col gap-2.5'
					>
						<h2
							id='template-versions-title'
							className='text-[15px] font-semibold'
						>
							{t("byVersion")}
						</h2>
						<div className='overflow-hidden rounded-[12px] border bg-card'>
							{query.isPending ? (
								<div className='p-5'>
									<Skeleton className='h-5 w-1/2' />
								</div>
							) : versions.length === 0 ? (
								<p className='px-4 py-6 text-sm text-muted-foreground'>
									{t("noVersions")}
								</p>
							) : (
								<table className='w-full text-sm'>
									<thead className='border-b bg-muted/30 text-xs text-muted-foreground'>
										<tr>
											<th className='px-4 py-2 text-left font-medium'>{t("version")}</th>
											<th className='px-4 py-2 text-right font-medium'>{t("columns.uses")}</th>
											<th className='px-4 py-2 text-right font-medium'>
												{t("columns.paidPurchases")}
											</th>
											<th className='px-4 py-2 text-right font-medium'>
												{t("columns.grossRevenue")}
											</th>
											<th className='px-4 py-2 text-right font-medium'>
												{t("columns.earnings")}
											</th>
										</tr>
									</thead>
									<tbody className='divide-y'>
										{versions.map((version) => (
											<tr key={version.versionId}>
												<td className='px-4 py-2.5 font-medium'>
													v{version.versionNumber}
												</td>
												<td className='px-4 py-2.5 text-right tabular-nums text-muted-foreground'>
													{version.uses}
												</td>
												<td className='px-4 py-2.5 text-right tabular-nums text-muted-foreground'>
													{version.paidPurchases}
												</td>
												<td className='px-4 py-2.5 text-right tabular-nums text-muted-foreground'>
													{formatVnd(version.grossRevenue, locale)}
												</td>
												<td className='px-4 py-2.5 text-right font-medium tabular-nums'>
													{formatVnd(version.earnings, locale)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
							{/* Views happen on the listing, before anyone picks a version. */}
							<p className='border-t px-4 py-2.5 text-xs text-muted-foreground'>
								{t("viewsNote")}
							</p>
						</div>
					</section>

					<TemplateSalesTable sales={sales} isLoading={query.isPending} />

					<TemplateReviewsSection templateId={templateId} />
				</>
			)}
		</section>
	);
}

function TemplateSalesTable({
	sales,
	isLoading,
}: {
	sales: TemplateAnalyticsSale[];
	isLoading: boolean;
}) {
	const t = useTranslations("creator.analytics");
	const locale = useLocale();
	const paidAtFormatter = new Intl.DateTimeFormat(toIntlLocale(locale), {
		dateStyle: locale === "vi" ? "short" : "medium",
		timeStyle: "short",
		timeZone: "Asia/Ho_Chi_Minh",
	});
	const rateFormatter = new Intl.NumberFormat(toIntlLocale(locale), {
		maximumFractionDigits: 2,
	});

	return (
		<section
			aria-labelledby='template-sales-title'
			className='flex flex-col gap-2.5'
		>
			<div className='flex flex-col gap-0.5'>
				<h2 id='template-sales-title' className='text-[15px] font-semibold'>
					{t("sales")}
				</h2>
				<p className='text-xs text-muted-foreground'>
					{t("salesNote")}
				</p>
			</div>
			<div className='overflow-hidden rounded-[12px] border bg-card'>
				{isLoading ? (
					<div className='p-5'>
						<Skeleton className='h-5 w-1/2' />
					</div>
				) : sales.length === 0 ? (
					<p className='px-4 py-6 text-sm text-muted-foreground'>
						{t("noSales")}
					</p>
				) : (
					<div className='overflow-x-auto'>
						<table className='w-full min-w-[640px] text-sm'>
							<thead className='border-b bg-muted/30 text-xs text-muted-foreground'>
								<tr>
									<th className='px-4 py-2 text-left font-medium'>{t("paidAt")}</th>
									<th className='px-4 py-2 text-left font-medium'>{t("order")}</th>
									<th className='px-4 py-2 text-left font-medium'>{t("version")}</th>
									<th className='px-4 py-2 text-right font-medium'>{t("columns.grossRevenue")}</th>
									<th className='px-4 py-2 text-right font-medium'>
										{t("fee")}
									</th>
									<th className='px-4 py-2 text-right font-medium'>{t("columns.earnings")}</th>
								</tr>
							</thead>
							<tbody className='divide-y'>
								{sales.map((sale) => (
									<tr key={sale.purchaseId}>
										<td className='px-4 py-2.5 whitespace-nowrap tabular-nums text-muted-foreground'>
											{paidAtFormatter.format(new Date(sale.paidAt))}
										</td>
										<td className='px-4 py-2.5 font-mono text-xs text-foreground'>
											{sale.orderCode}
										</td>
										<td className='px-4 py-2.5 text-muted-foreground'>
											{sale.versionNumber === null
												? "—"
												: `v${sale.versionNumber}`}
										</td>
										<td className='px-4 py-2.5 text-right tabular-nums whitespace-nowrap text-muted-foreground'>
											{formatVnd(sale.amount, locale)}
										</td>
										<td className='px-4 py-2.5 text-right tabular-nums whitespace-nowrap text-muted-foreground'>
											{formatVnd(sale.platformFeeAmount, locale)}
											<span className='ml-1 text-xs text-muted-foreground'>
												({rateFormatter.format(sale.commissionRateBps / 100)}%)
											</span>
										</td>
										<td className='px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap'>
											{formatVnd(sale.earnings, locale)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
						{sales.length === SALES_LIMIT && (
							<p className='border-t px-4 py-2.5 text-xs text-muted-foreground'>
								{t("latestSales", { count: SALES_LIMIT })}
							</p>
						)}
					</div>
				)}
			</div>
		</section>
	);
}
