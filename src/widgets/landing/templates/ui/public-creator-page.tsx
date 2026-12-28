"use client";

import axios from "axios";
import { ArrowLeft, Calendar, Heart, Star, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import {
	CREATOR_LINK_KEYS,
	CreatorAvatar,
	CreatorLinkIcon,
	type CreatorLinkKey,
	type PublicCreatorProfile,
	usePublicCreator,
} from "@/entities/creator";
import { useInfinitePublicTemplates } from "@/entities/template";
import type { PublicTemplateSort } from "@/entities/template/model/template.types";
import { useFormatRatingSummary } from "@/features/template-feedback";
import { formatCompactNumber, toIntlLocale } from "@/shared/lib/locale-format";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { CategoryChip, SORT_OPTIONS } from "./public-template-gallery";
import TemplateCard from "./template-card";

const LINK_LABELS: Record<CreatorLinkKey, string> = {
	website: "Website",
	x: "X",
	github: "GitHub",
	linkedin: "LinkedIn",
	youtube: "YouTube",
	facebook: "Facebook",
};

export function PublicCreatorPage({ handle }: { handle: string }) {
	const t = useTranslations("marketplace.creator");
	const query = usePublicCreator(handle);
	const isNotFound =
		axios.isAxiosError(query.error) && query.error.response?.status === 404;

	if (query.isPending) {
		return (
			<div className='mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8'>
				<Skeleton className='h-48 w-full rounded-xl' />
				<Skeleton className='h-8 w-64 rounded-lg' />
				<Skeleton className='h-4 w-96 max-w-full rounded' />
			</div>
		);
	}

	if (isNotFound || !query.data) {
		return (
			<div className='mx-auto max-w-xl px-4 py-16 text-center sm:px-6 sm:py-20'>
				<div
					role={isNotFound ? undefined : "alert"}
					className='space-y-4 rounded-xl border border-border bg-card p-8 sm:p-10'
				>
					<div className='mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground'>
						<UserRound className='size-6' />
					</div>
					<h1 className='text-2xl font-bold tracking-tight text-foreground'>
						{isNotFound ? t("notFound") : t("loadFailed")}
					</h1>
					<div className='flex justify-center gap-2 pt-2'>
						{!isNotFound && (
							<Button variant='outline' onClick={() => query.refetch()}>
								{t("tryAgain")}
							</Button>
						)}
						<Button asChild variant='outline'>
							<Link href='/templates'>
								<ArrowLeft className='mr-2 size-4' />
								{t("browse")}
							</Link>
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className='mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8'>
			<CreatorHeader creator={query.data} />
			<CreatorTemplates handle={query.data.handle} />
		</div>
	);
}

function CreatorHeader({ creator }: { creator: PublicCreatorProfile }) {
	const t = useTranslations("marketplace.creator");
	const locale = useLocale();
	const formatRatingSummary = useFormatRatingSummary();
	const links = CREATOR_LINK_KEYS.filter((key) => creator.links[key]);
	const { stats } = creator;

	return (
		<section aria-labelledby='creator-name'>
			<div className='relative h-44 w-full overflow-hidden rounded-[16px] border border-border/50 bg-gradient-to-r from-[#c9d6f2] to-[#eadff2] sm:h-[200px] dark:from-slate-800 dark:to-indigo-950'>
				{creator.cover_url && (
					/* eslint-disable-next-line @next/next/no-img-element */
					<img
						src={creator.cover_url}
						alt=''
						className='h-full w-full object-cover'
					/>
				)}
			</div>

			<div className='relative z-10 -mt-12 px-4 sm:px-6'>
				<CreatorAvatar
					src={creator.avatar_url}
					name={creator.display_name || creator.handle}
					className='size-24 shrink-0 rounded-full border-4 border-background text-[30px] shadow-md ring-1 ring-border/40'
				/>

				<div className='mt-3 flex flex-col gap-1.5'>
					<div className='flex flex-wrap items-baseline gap-2.5'>
						<h1
							id='creator-name'
							className='break-words text-2xl font-bold tracking-[-0.6px] text-foreground sm:text-[30px] sm:leading-[36px]'
						>
							{creator.display_name}
						</h1>
						<p className='text-[13px] text-muted-foreground'>@{creator.handle}</p>
					</div>

					{creator.headline && (
						<p className='text-[15px] text-muted-foreground'>
							{creator.headline}
						</p>
					)}

					{creator.bio && (
						<p className='max-w-[640px] whitespace-pre-line text-[14px] leading-[22px] text-foreground'>
							{creator.bio}
						</p>
					)}

					{links.length > 0 && (
						<ul aria-label={t("linksLabel")} className='mt-1 flex flex-wrap items-center gap-3.5'>
							{links.map((key) => (
								<li key={key}>
									<a
										href={creator.links[key] ?? undefined}
										target='_blank'
										rel='noopener noreferrer nofollow ugc'
										className='inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
									>
										<CreatorLinkIcon linkKey={key} />
										{LINK_LABELS[key]}
									</a>
								</li>
							))}
						</ul>
					)}

					<dl className='mt-2 flex flex-wrap gap-x-9 gap-y-3 pt-3'>
						<div className='flex flex-col gap-0.5'>
							<dt className='text-[12px] text-muted-foreground'>{t("templates")}</dt>
							<dd className='text-[15px] font-semibold text-foreground'>
								{formatCompactNumber(stats.template_count, locale)}
							</dd>
						</div>
						<div className='flex flex-col gap-0.5'>
							<dt className='text-[12px] text-muted-foreground'>{t("averageRating")}</dt>
							<dd className='inline-flex items-center gap-1 text-[15px] font-semibold text-foreground'>
								<Star
									className={
										stats.rating_count
											? "size-3.5 fill-amber-400 text-amber-400"
											: "size-3.5 text-muted-foreground"
									}
									aria-hidden
								/>
								{formatRatingSummary(stats.rating_average, stats.rating_count)}
							</dd>
						</div>
						<div className='flex flex-col gap-0.5'>
							<dt className='text-[12px] text-muted-foreground'>{t("likes")}</dt>
							<dd className='text-[15px] font-semibold text-foreground'>
								{formatCompactNumber(stats.like_count, locale)}
							</dd>
						</div>
						<div className='flex flex-col gap-0.5'>
							<dt className='text-[12px] text-muted-foreground'>{t("joined")}</dt>
							<dd className='text-[15px] font-semibold text-foreground'>
								{new Date(creator.joined_at).toLocaleDateString(toIntlLocale(locale), {
									month: "short",
									year: "numeric",
								})}
							</dd>
						</div>
					</dl>
				</div>
			</div>
		</section>
	);
}

function CreatorTemplates({ handle }: { handle: string }) {
	const t = useTranslations("marketplace.creator");
	const tGallery = useTranslations("marketplace.gallery");
	const [sort, setSort] = useState<PublicTemplateSort>("newest");
	const {
		data,
		isLoading,
		isError,
		refetch,
		hasNextPage,
		fetchNextPage,
		isFetchingNextPage,
	} = useInfinitePublicTemplates({ creator: handle, sort, limit: 12 });
	const templates = data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<section aria-labelledby='creator-templates-title' className='mt-10 space-y-5'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
				<h2
					id='creator-templates-title'
					className='text-xl font-semibold tracking-tight text-foreground'
				>
					{t("templates")}
				</h2>
				<div role='group' aria-label={t("sort")} className='flex flex-wrap gap-2'>
					{SORT_OPTIONS.map((option) => (
						<CategoryChip
							key={option}
							label={tGallery(`sort.${option}`)}
							selected={sort === option}
							onClick={() => setSort(option)}
						/>
					))}
				</div>
			</div>

			{isLoading ? (
				<div className='grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3'>
					{[0, 1, 2].map((index) => (
						<Skeleton key={index} className='h-72 rounded-xl' />
					))}
				</div>
			) : isError ? (
				<div role='alert' className='py-12 text-center text-sm text-destructive'>
					<p>{t("templatesFailed")}</p>
					<Button variant='outline' className='mt-4' onClick={() => refetch()}>
						{t("tryAgain")}
					</Button>
				</div>
			) : templates.length === 0 ? (
				<p className='rounded-xl border border-dashed border-border bg-card/40 p-10 text-center text-sm text-muted-foreground'>
					{sort === "newest" ? t("empty") : tGallery(`emptySort.${sort}`)}
				</p>
			) : (
				<>
					<div className='grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3'>
						{templates.map((template) => (
							<TemplateCard
								key={template.id}
								item={template}
								href={`/templates/${template.id}`}
							/>
						))}
					</div>
					{hasNextPage && (
						<div className='flex justify-center'>
							<Button
								variant='outline'
								disabled={isFetchingNextPage}
								onClick={() => fetchNextPage()}
							>
								{isFetchingNextPage ? t("loadingMore") : t("loadMore")}
							</Button>
						</div>
					)}
				</>
			)}
		</section>
	);
}
