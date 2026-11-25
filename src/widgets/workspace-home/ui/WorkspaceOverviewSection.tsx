"use client";

import { useWorkspaceOverview } from "@/entities/workspace/model/workspace.queries";
import { Skeleton } from "@/shared/ui/skeleton";

interface WorkspaceOverviewSectionProps {
	workspaceId?: string;
}

export function WorkspaceOverviewSection({
	workspaceId,
}: WorkspaceOverviewSectionProps) {
	const { data, isLoading, isError } = useWorkspaceOverview(workspaceId);

	if (isError) return null;

	const metrics = data?.metrics;
	const tiles = [
		{ label: "Pages", value: metrics?.pages },
		{ label: "Databases", value: metrics?.databases },
		{ label: "Members", value: metrics?.members },
		{ label: "Updated this week", value: metrics?.updatedLast7Days },
	];

	return (
		<section className='space-y-3' aria-labelledby='workspace-overview-heading'>
			<h2
				id='workspace-overview-heading'
				className='text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground'
			>
				Overview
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
