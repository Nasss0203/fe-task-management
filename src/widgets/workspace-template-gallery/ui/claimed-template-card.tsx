"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { getTemplateCoverTone } from "@/entities/template/model/template-cover-tone";
import { formatDate } from "@/shared/lib/locale-format";
import { cn } from "@/shared/lib/utils";
import type { ClaimedTemplateCardModel } from "../model/claimed-template-card.model";
import { TemplateCardShell } from "./template-card-shell";

const TEMPLATE_BADGE_CLASS =
	"rounded-[4px] border-input px-1.5 py-px text-[10px] font-semibold leading-[15px] text-muted-foreground";

interface ClaimedTemplateCardProps {
	template: ClaimedTemplateCardModel;
	onDetails: () => void;
	onUse: () => void;
}

export function ClaimedTemplateCard({
	template,
	onDetails,
	onUse,
}: ClaimedTemplateCardProps) {
	const t = useTranslations("marketplace.library");
	const locale = useLocale();
	const sourceLabel = t(`sources.${template.sourceLabel}`);
	const name = template.isRestricted ? t("restrictedName") : template.name;
	const description = template.isRestricted
		? t("restrictedDescription")
		: template.description;
	const statusMessage = template.statusKey
		? t(`statuses.${template.statusKey}`)
		: null;
	const [failedCover, setFailedCover] = useState<string | null>(null);
	const coverUrl = getCoverUrl(template.cover_url);
	let date = t("unknownDate");
	try {
		date = formatDate(template.claimed_at, locale);
	} catch {
		/* Invalid dates use the fallback. */
	}

	const consumerDetailHref = template.canNavigateToPublicDetail
		? `/dashboard/templates/${template.id}`
		: null;

	const previewVisual =
		coverUrl && failedCover !== coverUrl ? (
			// Only the allowed cover supplied by the library; no snapshot or thumbnail lookup.
			// eslint-disable-next-line @next/next/no-img-element
			<img
				src={coverUrl}
				alt=''
				className='h-full w-full object-cover'
				onError={() => setFailedCover(coverUrl)}
			/>
		) : (
			<div
				className={cn(
					"flex h-full w-full items-center justify-center p-6",
					getTemplateCoverTone(template.id),
				)}
				aria-hidden='true'
			>
				<div className='flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-background text-[28px] text-foreground'>
					{template.isRestricted ? (
						<Lock className='size-7 text-muted-foreground' />
					) : template.icon ? (
						<span className='max-w-full truncate px-2'>
							{template.icon}
						</span>
					) : (
						<FileText className='size-7' />
					)}
				</div>
			</div>
		);

	return (
		<TemplateCardShell
			onClick={
				template.allowDetails
					? () => onDetails()
					: undefined
			}
			className='min-w-0 overflow-hidden [&_h3]:min-w-0 [&_h3]:break-all [&_p]:break-words'
			preview={
				consumerDetailHref ? (
					<Link
						href={consumerDetailHref}
						tabIndex={-1}
						aria-hidden='true'
						onClick={(e) => e.stopPropagation()}
						className='block h-full w-full'
					>
						{previewVisual}
					</Link>
				) : (
					previewVisual
				)
			}
			badges={
				<>
					<Badge variant='outline' className={TEMPLATE_BADGE_CLASS}>
						{sourceLabel}
					</Badge>
					{template.isFree && (
						<Badge variant='outline' className={TEMPLATE_BADGE_CLASS}>
							{t("free")}
						</Badge>
					)}
				</>
			}
			meta={
				<div className='flex w-full min-w-0 flex-col gap-2 text-[11px] leading-[17px]'>
					<div className='flex flex-wrap items-center justify-between gap-x-2 gap-y-1'>
						<span className='min-w-0 truncate text-faint'>
							{sourceLabel}{" "}
							<time dateTime={template.claimed_at}>{date}</time>
						</span>
						{template.version && (
							<span className='shrink-0 font-medium text-muted-foreground'>
								{t("latest", { number: template.version.version_number })}
							</span>
						)}
					</div>
					{statusMessage && (
						<p
							className='line-clamp-1 text-amber-700 dark:text-amber-500'
							title={statusMessage}
						>
							{statusMessage}
						</p>
					)}
				</div>
			}
			title={
				consumerDetailHref ? (
					<Link
						href={consumerDetailHref}
						onClick={(e) => e.stopPropagation()}
						title={name}
						className='hover:underline focus-visible:outline-2 focus-visible:outline-ring rounded-xs'
					>
						{name}
					</Link>
				) : (
					<span title={name}>{name}</span>
				)
			}
			description={description || t("noDescription")}
			footer={
				<div className='flex items-center gap-2'>
					<Button
						variant='outline'
						size='sm'
						disabled={!template.allowDetails}
						onClick={(e) => {
							e.stopPropagation();
							onDetails();
						}}
						className='h-[30px] min-w-0 flex-1 rounded-md text-[13px]'
					>
						{t("details")}
					</Button>
					<Button
						size='sm'
						disabled={!template.allowUseAttempt}
						onClick={(e) => {
							e.stopPropagation();
							onUse();
						}}
						className='h-[30px] min-w-0 flex-1 rounded-md text-[13px]'
					>
						{t("useTemplate")}
					</Button>
				</div>
			}
		/>
	);
}

/** Ignore malformed covers without changing the API or library projection. */
function getCoverUrl(value: string | null): string | null {
	if (!value?.trim()) return null;
	try {
		const url = new URL(value, "https://taskmanly.invalid");
		return url.protocol === "https:" || url.protocol === "http:" ? value : null;
	} catch {
		return null;
	}
}
