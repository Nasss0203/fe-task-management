"use client";

import { useTranslations } from "next-intl";
import { useWorkspaceOverview } from "@/entities/workspace/model/workspace.queries";
import { Skeleton } from "@/shared/ui/skeleton";

interface WorkspaceOverviewSectionProps {
	workspaceId?: string;
}

export function WorkspaceOverviewSection({
	workspaceId,
}: WorkspaceOverviewSectionProps) {
	const t = useTranslations("home");
	const { data, isLoading, isError } = useWorkspaceOverview(workspaceId);

	if (isError) return null;

	const metrics = data?.metrics;
	const tiles = [
		{ label: t("metrics.pages"), value: metrics?.pages },
		{ label: t("metrics.databases"), value: metrics?.databases },
		{ label: t("metrics.members"), value: metrics?.members },
		{ label: t("metrics.updatedThisWeek"), value: metrics?.updatedLast7Days },
	];

	return (
		<section className='space-y-3' aria-labelledby='workspace-overview-heading'>
			<h2
				id='workspace-overview-heading'
				className='text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground'
			>
				{t("overview")}
			</h2>

			<dl className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
				{tiles.map((tile) => (
					<div
						key={tile.label}
						className='rounded-xl border border-border bg-card p-3.5 shadow-xs'
					>
						<dt className='text-xs text-muted-foreground'>{tile.label}</dt>
						<dd className='mt-1 text-xl font-semibold tabular-nums text-foreground'>
							{isLoading || tile.value === undefined ? (
								<Skeleton className='h-7 w-10' />
							) : (
								tile.value
							)}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
