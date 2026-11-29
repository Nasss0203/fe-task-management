"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, LayoutTemplate, Plus } from "lucide-react";
import Link from "next/link";

import { useInfiniteTemplates } from "@/entities/template";
import { useUser } from "@/features/auth";
import { Button } from "@/shared/ui/button";
import { CreatorTemplateTable } from "@/widgets/creator-templates";
import { CreatorPerformance } from "./creator-performance";

const RECENT_LIMIT = 5;

const GUIDE_STEPS = ["create", "publish", "list"] as const;

export function CreatorOverviewPage() {
	const t = useTranslations("creator.overview");
	const { user } = useUser();
	// Generated usernames end in "_<timestamp>"; hide that noise in the greeting.
	const name = user?.username?.replace(/_\d{6,}$/, "");

	return (
		<div className='flex flex-col gap-10'>
			<header className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
				<div className='flex min-w-0 flex-col gap-1'>
					<p className='truncate text-sm text-muted-foreground'>
						{name ? t("welcomeName", { name }) : t("welcome")}
					</p>
					<h1 className='text-2xl font-semibold tracking-tight'>{t("title")}</h1>
					<p className='text-sm text-muted-foreground'>
						{t("description")}
					</p>
				</div>
				<Button asChild size='sm' className='w-fit shrink-0'>
					<Link href='/dashboard'>
						<Plus className='size-4' />
						{t("createFromPage")}
					</Link>
				</Button>
			</header>

			<CreatorPerformance />

			<section
				aria-labelledby='creator-guide-title'
				className='rounded-xl border bg-card'
			>
				<div className='border-b px-5 py-4'>
					<h2 id='creator-guide-title' className='text-sm font-semibold'>
						{t("getStarted")}
					</h2>
					<p className='text-xs text-muted-foreground'>
						{t("threeSteps")}
					</p>
				</div>
				<ol className='grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0'>
					{GUIDE_STEPS.map((step, index) => (
						<li key={step} className='flex gap-3 p-5'>
							<span className='flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums text-foreground'>
								{index + 1}
							</span>
							<div className='flex min-w-0 flex-col gap-1'>
								<h3 className='text-sm font-semibold'>{t(`steps.${step}.title`)}</h3>
								<p className='text-[13px] leading-relaxed text-muted-foreground'>
									{t(`steps.${step}.description`)}
								</p>
								{step === "create" && (
									<Link
										href='/dashboard'
										className='mt-1 inline-flex w-fit items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground'
									>
										{t("openWorkspace")}
										<ArrowRight className='size-3.5' />
									</Link>
								)}
							</div>
						</li>
					))}
				</ol>
			</section>

			<RecentTemplates />
		</div>
	);
}

function RecentTemplates() {
	const t = useTranslations("creator.overview");
	const query = useInfiniteTemplates({ scope: "mine", limit: RECENT_LIMIT });
	const templates = query.data?.pages[0]?.items ?? [];

	return (
		<section
			aria-labelledby='creator-recent-title'
			className='flex flex-col gap-3'
		>
			<div className='flex items-center justify-between'>
				<h2 id='creator-recent-title' className='text-base font-semibold'>
					{t("recent")}
				</h2>
				{templates.length > 0 && (
					<Link
						href='/creator/templates'
						className='inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
					>
						{t("viewAll")}
						<ArrowRight className='size-3.5' />
					</Link>
				)}
			</div>

			<CreatorTemplateTable
				templates={templates}
				isPending={query.isPending}
				isError={query.isError}
				onRetry={() => query.refetch()}
				empty={
					<div className='flex flex-col items-center gap-3 px-6 py-12 text-center'>
						<span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
							<LayoutTemplate className='size-5 text-muted-foreground' />
						</span>
						<div className='flex flex-col gap-1'>
							<p className='text-sm font-medium'>{t("empty")}</p>
							<p className='max-w-sm text-sm text-muted-foreground'>
								{t("emptyText")}
							</p>
						</div>
					</div>
				}
			/>
		</section>
	);
}
