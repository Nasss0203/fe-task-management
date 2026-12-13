"use client";

import { ExternalLink, Plus, RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import {
	useTemplateListing,
	type PageTemplate,
	type TemplateVersion,
} from "@/entities/template";
import { formatDate } from "@/shared/lib/locale-format";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { formatVnd, isLimitedDemoConfig } from "../model/listing-form";
import {
	getListingState,
	LISTING_STATE_DOT,
} from "../model/listing-state";

interface TemplateMarketplaceSummaryProps {
	template: PageTemplate;
	versions: TemplateVersion[];
}

export function TemplateMarketplaceSummary({
	template,
	versions,
}: TemplateMarketplaceSummaryProps) {
	const t = useTranslations("creator.listing");
	const tState = useTranslations("creator.listingState");
	const locale = useLocale();
	const { data: listing, isPending, error, refetch } = useTemplateListing(
		template.id,
	);

	if (isPending) {
		return <Skeleton className='h-56 w-full rounded-xl' />;
	}

	if (error) {
		return (
			<div className='flex flex-col items-center gap-3 rounded-xl border px-6 py-10 text-center'>
				<p className='text-sm text-muted-foreground'>
					{t("summaryFailed")}
				</p>
				<Button variant='outline' size='sm' onClick={() => refetch()}>
					<RotateCw className='size-3.5' />
					{t("tryAgain")}
				</Button>
			</div>
		);
	}

	const state = getListingState(template, listing);
	const releasedVersion = versions.find(
		(version) => version.id === listing?.published_version_id,
	);
	const isArchived = template.status === "ARCHIVED";

	return (
		<section className='flex flex-col gap-4 rounded-[12px] border bg-card p-4'>
			<div className='flex flex-wrap items-center gap-2.5'>
				<h2 className='text-[14px] font-semibold'>{t("title")}</h2>
				<span className='inline-flex items-center gap-1.5 text-[13px] text-muted-foreground'>
					<span className={cn("size-[7px] rounded-full", LISTING_STATE_DOT[state])} />
					{tState(state)}
				</span>

				<div className='ml-auto flex flex-wrap items-center gap-2'>
					{state === "LIVE" && (
						<Button asChild variant='ghost' size='sm'>
							<Link href={`/templates/${template.id}`} target='_blank'>
								<ExternalLink className='size-3.5' />
								{t("viewPublic")}
							</Link>
						</Button>
					)}
					{isArchived ? (
						<Button
							variant={listing ? "outline" : "default"}
							size='sm'
							disabled
						>
							{!listing && <Plus className='size-3.5' />}
							{listing ? t("edit") : t("setUp")}
						</Button>
					) : (
						<Button
							asChild
							variant={listing ? "outline" : "default"}
							size='sm'
						>
							<Link href={`/creator/templates/${template.id}/listing`}>
								{!listing && <Plus className='size-3.5' />}
								{listing ? t("edit") : t("setUp")}
							</Link>
						</Button>
					)}
				</div>
			</div>

			<dl className='grid grid-cols-2 gap-4 text-sm sm:grid-cols-4'>
				<Fact label={t("marketplaceVersion")}>
					{releasedVersion ? `v${releasedVersion.version_number}` : "—"}
				</Fact>
				<Fact label={t("price")}>
					{!listing
						? "—"
						: listing.offer_type === "PAID"
							? formatVnd(listing.price_amount ?? 0, locale)
							: t("free")}
				</Fact>
				<Fact label={t("preview")}>
					{listing?.preview_mode === "IMAGE"
						? t("screenshot")
						: listing?.preview_mode === "INTERACTIVE"
							? isLimitedDemoConfig(listing.demo_config)
								? t("limitedDemo")
								: t("liveDemo")
							: "—"}
				</Fact>
				<Fact label={t("listedOn")}>
					{listing?.published_at
						? formatDate(listing.published_at, locale)
						: "—"}
				</Fact>
			</dl>

			<p className='text-[12.5px] text-muted-foreground/80'>
				{t("publishNote")}
			</p>
		</section>
	);
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className='flex flex-col gap-0.5'>
			<dt className='text-[12px] text-muted-foreground'>{label}</dt>
			<dd className='text-[14px] font-medium'>{children}</dd>
		</div>
	);
}
