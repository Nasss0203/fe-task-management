"use client";

import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale/vi";
import { LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useSlackDeliveries } from "@/entities/notification/model/slack.queries";
import type { SlackDelivery } from "@/entities/notification/model/slack.types";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

const FAILURE_REASONS = new Set(["RATE_LIMITED", "DELIVERY_FAILED", "ACCESS_REVOKED"]);

export function formatNotificationType(type: string): string {
	const words = type.replace(/[._]/g, " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}

function DeliveryRow({ delivery }: { delivery: SlackDelivery }) {
	const t = useTranslations("settings.slackLog");
	const locale = useLocale();
	const failed = delivery.status === "FAILED";
	const reason =
		delivery.error && FAILURE_REASONS.has(delivery.error)
			? t(`reasons.${delivery.error}`)
			: null;
	const attempts =
		delivery.attempts > 1 ? t("afterAttempts", { count: delivery.attempts }) : "";

	return (
		<li className='flex items-start justify-between gap-4 py-3' data-testid='slack-delivery-row'>
			<div className='min-w-0 space-y-0.5'>
				<p className='truncate text-sm font-medium'>{delivery.title}</p>
				<p className='text-xs text-muted-foreground'>
					{formatNotificationType(delivery.notificationType)} ·{" "}
					{formatDistanceToNow(new Date(delivery.updatedAt), {
						addSuffix: true,
						locale: locale === "vi" ? vi : undefined,
					})}
				</p>
				{failed && reason ? (
					<p className='text-xs text-destructive'>
						{reason}
						{attempts}
					</p>
				) : null}
			</div>
			<span
				className={
					failed
						? "shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive"
						: "shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
				}
			>
				{failed ? t("failed") : t("sent")}
			</span>
		</li>
	);
}

type SlackDeliveryLogDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function SlackDeliveryLogDialog({ open, onOpenChange }: SlackDeliveryLogDialogProps) {
	const t = useTranslations("settings.slackLog");
	const tCommon = useTranslations("common");
	const { data, isLoading, isError, hasNextPage, fetchNextPage, isFetchingNextPage } =
		useSlackDeliveries(open);
	const deliveries = data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='gap-0 p-0 sm:max-w-lg'>
				<DialogHeader className='border-b border-border px-5 py-4'>
					<DialogTitle className='text-base'>{t("title")}</DialogTitle>
					<DialogDescription className='text-xs'>
						{t("description")}
					</DialogDescription>
				</DialogHeader>
				<div className='max-h-[60vh] overflow-y-auto px-5'>
					{isLoading ? (
						<div className='flex justify-center py-8'>
							<LoaderCircle className='size-4 animate-spin text-muted-foreground' aria-label={t("loading")} />
						</div>
					) : isError ? (
						<p className='py-8 text-center text-sm text-muted-foreground'>{t("loadFailed")}</p>
					) : deliveries.length === 0 ? (
						<p className='py-8 text-center text-sm text-muted-foreground'>{t("empty")}</p>
					) : (
						<ul className='divide-y divide-border'>
							{deliveries.map((delivery) => (
								<DeliveryRow key={delivery.id} delivery={delivery} />
							))}
						</ul>
					)}
				</div>
				{hasNextPage ? (
					<div className='flex justify-center border-t border-border px-5 py-3'>
						<Button
							type='button'
							variant='outline'
							size='sm'
							disabled={isFetchingNextPage}
							onClick={() => void fetchNextPage()}
						>
							{isFetchingNextPage ? t("loadingMore") : tCommon("loadMore")}
						</Button>
					</div>
				) : null}
			</DialogContent>
		</Dialog>
	);
}
