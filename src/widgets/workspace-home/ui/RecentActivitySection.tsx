"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { useActivityLabels } from "@/entities/activity/lib/use-activity-labels";
import { useWorkspaceActivities } from "@/entities/activity/model/activity.queries";
import type { ActivityItem } from "@/entities/activity/model/activity.types";
import { useFormatRelativeTime } from "@/shared/lib/format-relative-time";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

interface RecentActivitySectionProps {
	workspaceId?: string;
}

export function RecentActivitySection({ workspaceId }: RecentActivitySectionProps) {
	const t = useTranslations("home");
	const tCommon = useTranslations("common");
	const {
		data,
		isPending,
		isError,
		refetch,
		hasNextPage,
		fetchNextPage,
		isFetchingNextPage,
	} = useWorkspaceActivities(workspaceId);

	const items = data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<section className='space-y-3' aria-labelledby='recent-activity-heading'>
			<h2
				id='recent-activity-heading'
				className='text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground'
			>
				{t("recentActivity")}
			</h2>

			{isPending ? (
				<div className='space-y-2'>
					{Array.from({ length: 4 }).map((_, idx) => (
						<Skeleton key={idx} className='h-10 w-full rounded-lg' />
					))}
				</div>
			) : isError ? (
				<div className='flex items-center gap-2 text-xs text-muted-foreground'>
					<p>{t("recentActivityError")}</p>
					<Button variant='outline' size='sm' onClick={() => refetch()}>
						{tCommon("tryAgain")}
					</Button>
				</div>
			) : items.length === 0 ? (
				<div className='rounded-xl border border-dashed border-border p-5 text-center'>
					<p className='text-xs text-muted-foreground'>{t("recentActivityEmpty")}</p>
				</div>
			) : (
				<div className='rounded-xl border border-border bg-card'>
					<ul className='divide-y divide-border'>
						{items.map((item) => (
							<RecentActivityRow key={item.id} activity={item} />
						))}
					</ul>

					{hasNextPage && (
						<div className='border-t border-border p-1.5'>
							<Button
								variant='ghost'
								size='sm'
								className='w-full'
								disabled={isFetchingNextPage}
								onClick={() => fetchNextPage()}
							>
								{isFetchingNextPage ? tCommon("loadingEllipsis") : t("showMore")}
							</Button>
						</div>
					)}
				</div>
			)}
		</section>
	);
}

function RecentActivityRow({ activity }: { activity: ActivityItem }) {
	const t = useTranslations("home");
	const tCommon = useTranslations("common");
	const labels = useActivityLabels();
	const formatRelativeTime = useFormatRelativeTime();
	const name = labels.actorName(activity.actor);
	const { icon: Icon, text, subject } = labels.presentation(activity);
	const page = activity.page;

	return (
		<li className='flex items-start gap-2.5 px-3.5 py-2.5 text-sm'>
			<Avatar className='mt-0.5 size-6 shrink-0'>
				<AvatarFallback className='bg-ring text-[10px] font-semibold text-white'>
					{name.charAt(0).toUpperCase()}
				</AvatarFallback>
			</Avatar>

			<div className='min-w-0 flex-1'>
				<p className='leading-snug'>
					<span className='font-medium'>{name}</span>{" "}
					<span className='text-muted-foreground'>{text}</span>
					{subject && <span className='font-medium'> {subject}</span>}
					{page && (
						<>
							<span className='text-muted-foreground'> {t("in")} </span>
							<Link
								href={`/page/${page.id}`}
								className='font-medium underline-offset-2 hover:underline'
							>
								{page.icon ? `${page.icon} ` : ""}
								{page.title || tCommon("untitled")}
							</Link>
						</>
					)}
				</p>
				<p className='mt-0.5 flex items-center gap-1 text-xs text-faint'>
					<Icon className='size-3' />
					{formatRelativeTime(activity.createdAt)}
				</p>
			</div>
		</li>
	);
}
