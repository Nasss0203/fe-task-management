"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { useSharedWithMePages } from "@/entities/page-share/model/page-share.queries";
import { Skeleton } from "@/shared/ui/skeleton";

interface SharedPagesSectionProps {
	workspaceId?: string;
}

export function SharedPagesSection({ workspaceId }: SharedPagesSectionProps) {
	const t = useTranslations("home");
	const tCommon = useTranslations("common");
	const router = useRouter();
	const { data: sharedPages = [], isLoading, isError } = useSharedWithMePages();

	// Optionally prioritize/filter pages belonging to the active workspace if present
	const displayedPages =
		workspaceId && sharedPages.some((p) => p.workspace_id === workspaceId)
			? sharedPages.filter((p) => p.workspace_id === workspaceId)
			: sharedPages;

	return (
		<section className='space-y-3' aria-labelledby='shared-pages-heading'>
			<h2
				id='shared-pages-heading'
				className='text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground'
			>
				{t("sharedWithMe")}
			</h2>

			{isLoading ? (
				<div className='divide-y divide-border rounded-xl border border-border bg-card'>
					{Array.from({ length: 3 }).map((_, idx) => (
						<div key={idx} className='flex items-center justify-between p-3'>
							<Skeleton className='h-4 w-40' />
							<Skeleton className='h-4 w-16' />
						</div>
					))}
				</div>
			) : isError ? (
				<p className='text-xs text-muted-foreground'>
					{t("sharedError")}
				</p>
			) : displayedPages.length === 0 ? (
				<div className='rounded-xl border border-dashed border-border p-5 text-center'>
					<p className='text-xs text-muted-foreground'>
						{t("sharedEmpty")}
					</p>
				</div>
			) : (
				<div className='divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs'>
					{displayedPages.slice(0, 6).map((page) => (
						<button
							key={page.id}
							type='button'
							onClick={() => router.push(`/page/${page.id}`)}
							className='flex h-11.5 w-full items-center justify-between px-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
						>
							<div className='flex min-w-0 items-center gap-2.5'>
								<span className='text-sm shrink-0'>
									{page.icon || "📄"}
								</span>
								<span className='truncate text-[13.5px] font-medium text-foreground'>
									{page.title || tCommon("untitled")}
								</span>
							</div>

							<span className='ml-4 inline-flex shrink-0 items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground'>
								{tCommon.has(`accessLevels.${page.accessLevel}`)
									? tCommon(`accessLevels.${page.accessLevel}`)
									: page.accessLevel}
							</span>
						</button>
					))}
				</div>
			)}
		</section>
	);
}
