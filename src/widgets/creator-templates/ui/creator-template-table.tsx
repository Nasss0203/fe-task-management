"use client";

import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale/vi";
import { RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import {
	type PageTemplate,
	useCreatorTemplatesAnalytics,
} from "@/entities/template";
import type { TemplateAnalyticsTotals } from "@/entities/template/model/template.types";
import { useUser } from "@/features/auth";
import { formatVnd } from "@/shared/lib/currency";
import { formatCompactNumber, toIntlLocale } from "@/shared/lib/locale-format";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import {
	getTemplateDisplayStatus,
	TemplateIcon,
	TemplateStatusLabel,
	TemplateVisibilityLabel,
} from "./template-meta";
import { TemplateRowActions } from "./template-row-actions";

// All-time metric columns only appear from xl, where the name column still has room.
const ROW_GRID =
	"grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 md:grid-cols-[minmax(0,1fr)_112px_64px_104px_120px] xl:grid-cols-[minmax(0,1fr)_104px_56px_96px_56px_56px_88px_112px] xl:gap-3";

const METRIC_CELL =
	"hidden text-right text-sm tabular-nums text-muted-foreground xl:block";

const formatCompactVnd = (amount: number, locale: string) =>
	new Intl.NumberFormat(toIntlLocale(locale), {
		style: "currency",
		currency: "VND",
		notation: "compact",
	}).format(amount);

interface CreatorTemplateTableProps {
	templates: PageTemplate[];
	isPending: boolean;
	isError: boolean;
	onRetry: () => void;
	empty: ReactNode;
	skeletonRows?: number;
}

export function CreatorTemplateTable({
	templates,
	isPending,
	isError,
	onRetry,
	empty,
	skeletonRows = 3,
}: CreatorTemplateTableProps) {
	const t = useTranslations("creator.templates");
	const showHeader = isPending || (!isError && templates.length > 0);
	const { user } = useUser();
	// One request for every row; the table has no period picker, so it shows all-time.
	const analytics = useCreatorTemplatesAnalytics({
		userId: user?.id,
		period: "all",
	});
	const totalsById = new Map(
		analytics.data?.items.map((item) => [item.templateId, item.totals]),
	);

	return (
		<div className='overflow-hidden rounded-[12px] border bg-card'>
			{showHeader && (
				<div className='hidden items-center border-b bg-muted/30 pr-2 text-xs font-medium text-muted-foreground md:flex'>
					<div className={cn(ROW_GRID, "flex-1 px-4 py-2")}>
						<span>{t("name")}</span>
						<span>{t("visibility")}</span>
						<span>{t("version")}</span>
						<span>{t("status")}</span>
						<span className='hidden text-right xl:block' title={t("metricHint")}>
							{t("views")}
						</span>
						<span className='hidden text-right xl:block' title={t("metricHint")}>
							{t("uses")}
						</span>
						<span className='hidden text-right xl:block' title={t("metricHint")}>
							{t("revenue")}
						</span>
						<span className='text-right'>{t("lastUpdated")}</span>
					</div>
					<span className='w-16 text-center'>{t("actions")}</span>
				</div>
			)}

			{isPending ? (
				<ul aria-label={t("loading")} className='divide-y'>
					{Array.from({ length: skeletonRows }, (_, index) => (
						<li key={index} className='flex items-center gap-3 px-4 py-3'>
							<Skeleton className='size-8 rounded-md' />
							<Skeleton className='h-4 w-1/3' />
						</li>
					))}
				</ul>
			) : isError ? (
				<div className='flex flex-col items-center gap-3 px-6 py-10 text-center'>
					<p className='text-sm text-muted-foreground'>
						{t("loadFailed")}
					</p>
					<Button variant='outline' size='sm' onClick={onRetry}>
						<RotateCw className='size-3.5' />
						{t("tryAgain")}
					</Button>
				</div>
			) : templates.length === 0 ? (
				empty
			) : (
				<ul className='divide-y'>
					{templates.map((template) => (
						<CreatorTemplateRow
							key={template.id}
							template={template}
							totals={totalsById.get(template.id)}
						/>
					))}
				</ul>
			)}
		</div>
	);
}

function CreatorTemplateRow({
	template,
	totals,
}: {
	template: PageTemplate;
	/** Undefined while analytics load or if they failed; the row still renders. */
	totals?: TemplateAnalyticsTotals;
}) {
	const t = useTranslations("creator.templates");
	const locale = useLocale();
	const version = template.version
		? `v${template.version.version_number}`
		: "—";
	const updated = formatDistanceToNow(new Date(template.updated_at), {
		addSuffix: true,
		locale: locale === "vi" ? vi : undefined,
	});

	return (
		<li className='flex items-center pr-2 transition-colors hover:bg-muted/50'>
			<Link
				href={`/creator/templates/${template.id}`}
				className={cn(
					ROW_GRID,
					"min-w-0 flex-1 px-4 py-3 focus-visible:bg-muted/50 focus-visible:outline-none",
				)}
			>
				<div className='flex min-w-0 items-center gap-3'>
					<TemplateIcon template={template} />
					<div className='min-w-0'>
						<p className='truncate text-sm font-medium'>{template.name}</p>
						<p className='truncate text-xs text-muted-foreground md:hidden'>
							{version} · {t("updatedAgo", { date: updated })}
						</p>
						{template.description && (
							<p className='hidden truncate text-xs text-muted-foreground md:block'>
								{template.description}
							</p>
						)}
					</div>
				</div>

				<TemplateVisibilityLabel
					visibility={template.visibility}
					className='hidden md:inline-flex'
				/>
				<span className='hidden text-sm tabular-nums text-muted-foreground md:block'>
					{version}
				</span>
				<TemplateStatusLabel
					status={getTemplateDisplayStatus(
						template.status,
						template.version?.status === "PUBLISHED",
					)}
					className='text-xs md:text-sm'
				/>
				<span className={METRIC_CELL}>
					{totals ? formatCompactNumber(totals.views, locale) : "—"}
				</span>
				<span className={METRIC_CELL}>
					{totals ? formatCompactNumber(totals.uses, locale) : "—"}
				</span>
				<span
					className={cn(METRIC_CELL, "truncate")}
					title={totals ? formatVnd(totals.grossRevenue, locale) : undefined}
				>
					{totals ? formatCompactVnd(totals.grossRevenue, locale) : "—"}
				</span>
				<span className='hidden text-right text-sm text-muted-foreground md:block'>
					{updated}
				</span>
			</Link>
			<div className='flex w-16 shrink-0 justify-center'>
				<TemplateRowActions template={template} />
			</div>
		</li>
	);
}
