import { Check, Minus, RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { SiStripe } from "react-icons/si";
import { toast } from "sonner";

import {
	useCancelSubscription,
	useResumeSubscription,
} from "@/entities/billing/model/billing.mutations";
import {
	useBillingPlans,
	useWorkspaceEntitlements,
	useWorkspacePaymentOrders,
	useWorkspaceSubscription,
} from "@/entities/billing/model/billing.queries";
import type {
	PaymentOrderStatus,
	WorkspaceEntitlementFeature,
	WorkspaceSubscriptionStatus,
} from "@/entities/billing/model/billing.types";
import { useWorkspaceAccess } from "@/entities/workspace/model/workspace.queries";
import { formatMegabytes, useBillingDialog } from "@/features/workspace-billing";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { toIntlLocale } from "@/shared/lib/locale-format";
import { cn } from "@/shared/lib/utils";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { useSettingsDialog } from "../../model/use-settings-dialog";
import {
	SettingsGroup,
	SettingsHeader,
	SettingsRow,
	formatSettingsDate,
} from "./settings-layout";

const STATUS_STYLES: Record<WorkspaceSubscriptionStatus, string> = {
	ACTIVE: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
	PENDING: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
	PAST_DUE: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
	CANCELED: "bg-muted text-muted-foreground",
	EXPIRED: "bg-muted text-muted-foreground",
};

const HIDDEN_FEATURE_CODES = new Set(["AI_REQUESTS_MONTHLY"]);

const FEATURE_LABEL_CODES = new Set([
	"MAX_MEMBERS",
	"MAX_TEAMSPACES",
	"MAX_STORAGE_MB",
	"MAX_FILE_SIZE_MB",
	"PUBLIC_PAGE",
]);

function usageLevel(usage: number, limit: number): "normal" | "warning" | "exceeded" {
	const ratio = limit > 0 ? usage / limit : 1;
	if (ratio >= 1) return "exceeded";
	if (ratio >= 0.8) return "warning";
	return "normal";
}

const LEVEL_BAR_CLASSES = {
	normal: "bg-primary",
	warning: "bg-amber-500",
	exceeded: "bg-destructive",
} as const;

function UsageItem({ feature }: { feature: WorkspaceEntitlementFeature }) {
	const t = useTranslations("settings.billing");
	const locale = useLocale();
	const label = FEATURE_LABEL_CODES.has(feature.code)
		? t(`features.${feature.code}`)
		: feature.name;

	if (typeof feature.limit === "boolean") {
		return (
			<li className='flex items-center gap-2 text-[13px] leading-5'>
				{feature.limit ? (
					<Check aria-hidden className='size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400' />
				) : (
					<Minus aria-hidden className='size-3.5 shrink-0 text-muted-foreground' />
				)}
				{label}: {feature.limit ? t("included") : t("notIncluded")}
			</li>
		);
	}

	const isMegabytes = feature.code === "MAX_STORAGE_MB" || feature.code === "MAX_FILE_SIZE_MB";
	const format = (value: number) =>
		isMegabytes ? formatMegabytes(value) : value.toLocaleString(toIntlLocale(locale));

	if (feature.usage === null) {
		return (
			<li className='flex items-center justify-between gap-3 text-[13px] leading-5'>
				<span>{label}</span>
				<span className='tabular-nums text-muted-foreground'>{format(feature.limit)}</span>
			</li>
		);
	}

	const usage = feature.usage;
	const level = usageLevel(usage, feature.limit);

	return (
		<li className='text-[13px] leading-5'>
			<div className='flex items-center justify-between gap-3'>
				<span>{label}</span>
				<span
					className={cn(
						"tabular-nums text-muted-foreground",
						level === "warning" && "text-amber-600 dark:text-amber-400",
						level === "exceeded" && "text-destructive",
					)}
				>
					{format(usage)} / {format(feature.limit)}
				</span>
			</div>
			<div
				role='progressbar'
				aria-label={t("usageOf", { label })}
				aria-valuemin={0}
				aria-valuemax={feature.limit}
				aria-valuenow={usage}
				data-level={level}
				className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted'
			>
				<div
					className={cn("h-full rounded-full", LEVEL_BAR_CLASSES[level])}
					style={{
						width: `${feature.limit > 0 ? Math.min(100, (usage / feature.limit) * 100) : 100}%`,
					}}
				/>
			</div>
		</li>
	);
}

type ConfirmAction = "cancel" | "resume";

interface BillingSectionProps {
	workspaceId: string;
}

const BillingSection = ({ workspaceId }: BillingSectionProps) => {
	const t = useTranslations("settings.billing");
	const tSettings = useTranslations("settings.common");
	const locale = useLocale();
	const setSettingsOpen = useSettingsDialog((state) => state.setOpen);
	const setBillingOpen = useBillingDialog((state) => state.setOpen);

	const subscriptionQuery = useWorkspaceSubscription(workspaceId);
	const plansQuery = useBillingPlans();
	const entitlementsQuery = useWorkspaceEntitlements(workspaceId);
	const { data: access } = useWorkspaceAccess(workspaceId);
	const canManage = access?.permissions.includes("workspace.update") ?? false;
	const cancelSubscription = useCancelSubscription(workspaceId);
	const resumeSubscription = useResumeSubscription(workspaceId);
	const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
	const [renderedAt] = useState(Date.now);
	const subscription = subscriptionQuery.data;
	const currentPlan = plansQuery.data?.items.find(
		(plan) => plan.code === subscription?.plan.code,
	);
	const currentPrice = currentPlan?.prices.find(
		(price) => price.id === subscription?.planPriceId,
	);
	const isFree = subscription?.plan.code === "FREE";

	const openPlans = () => {
		setSettingsOpen(false);
		setBillingOpen(true);
	};

	const header = (
		<SettingsHeader
			title={t("title")}
			description={t("description")}
		/>
	);

	if (subscriptionQuery.isPending) {
		return (
			<div>
				{header}
				<Skeleton className='h-44 w-full rounded-xl' />
			</div>
		);
	}

	if (subscriptionQuery.isError || !subscription) {
		return (
			<div>
				{header}
				<div
					role='alert'
					className='flex flex-col items-center gap-3 rounded-xl border py-12 text-center'
				>
					<p className='text-sm text-muted-foreground'>
						{t("loadFailed")}
					</p>
					<Button
						variant='outline'
						size='sm'
						onClick={() => void subscriptionQuery.refetch()}
					>
						<RotateCw className='size-3.5' />
						{tSettings("retry")}
					</Button>
				</div>
			</div>
		);
	}

	const periodEndInFuture =
		subscription.currentPeriodEnd !== null &&
		new Date(subscription.currentPeriodEnd).getTime() > renderedAt;
	const isActivePaid = !isFree && subscription.status === "ACTIVE";
	const canRenew = canManage && isActivePaid;
	const canCancel = canManage && isActivePaid && !subscription.cancelAtPeriodEnd;
	const canResume =
		canManage && isActivePaid && subscription.cancelAtPeriodEnd && periodEndInFuture;
	const showPastDue = canManage && subscription.status === "PAST_DUE";
	const pendingMutation =
		confirmAction === "resume" ? resumeSubscription : cancelSubscription;
	const usageFeatures =
		entitlementsQuery.data?.features.filter(
			(feature) => !HIDDEN_FEATURE_CODES.has(feature.code),
		) ?? [];

	const confirm = () => {
		if (!confirmAction) return;
		pendingMutation.mutate(undefined, {
			onSuccess: () => {
				toast.success(
					confirmAction === "cancel"
						? t("cancelScheduled")
						: t("resumed"),
				);
				setConfirmAction(null);
			},
			onError: (error) =>
				toast.error(
					getApiErrorMessage(
						error,
						confirmAction === "cancel"
							? t("cancelFailed")
							: t("resumeFailed"),
					),
				),
		});
	};

	return (
		<div>
			{header}

			<section className='mb-5 overflow-hidden rounded-xl border p-5'>
				<div className='flex flex-wrap items-start justify-between gap-4'>
					<div className='min-w-0'>
						<p className='text-[12.5px] leading-[19px] text-muted-foreground'>
							{t("currentPlan")}
						</p>
						<div className='mt-1 flex items-center gap-2'>
							<h3 className='text-lg font-semibold leading-[27px]'>{subscription.plan.name}</h3>
							<span
								className={cn(
									"rounded-full px-2 py-0.5 text-[11.5px] font-medium leading-[17px]",
									STATUS_STYLES[subscription.status],
								)}
							>
								{t(`statuses.${subscription.status}`)}
							</span>
						</div>
						<p className='mt-1 text-[13.5px] leading-5 text-muted-foreground'>
							{isFree
								? t("freeForever")
								: currentPrice
									? `${currentPrice.amount.toLocaleString(toIntlLocale(locale))} ${currentPrice.currency} / ${
											currentPrice.billingInterval === "YEARLY" ? t("year") : t("month")
										}`
									: (currentPlan?.description ?? "")}
						</p>
					</div>
					<div className='flex flex-wrap gap-2'>
						{canRenew && (
							<Button variant='outline' onClick={openPlans}>
								{t("renew")}
							</Button>
						)}
						<Button onClick={openPlans}>
							{isFree ? t("upgradePlan") : t("changePlan")}
						</Button>
					</div>
				</div>

				{showPastDue && (
					<div
						role='alert'
						className='mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-500/10 px-3.5 py-3 text-[13px] leading-5 text-amber-700 dark:text-amber-400'
					>
						<p>
							{t("expiredOn", { date: formatSettingsDate(subscription.currentPeriodEnd, locale) })}
							{subscription.accessEndsAt &&
								t("movesToFreeOn", { date: formatSettingsDate(subscription.accessEndsAt, locale) })}
						</p>
						<Button size='sm' onClick={openPlans}>
							{t("renew")}
						</Button>
					</div>
				)}

				{subscription.cancelAtPeriodEnd && subscription.status === "ACTIVE" && (
					<div className='mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-3.5 py-3 text-[13px] leading-5'>
						<p>
							{t("endsOn", { date: formatSettingsDate(subscription.currentPeriodEnd, locale) })}
						</p>
						{canResume && (
							<Button size='sm' variant='outline' onClick={() => setConfirmAction("resume")}>
								{t("resumePlan")}
							</Button>
						)}
					</div>
				)}

				<div className='pt-3.5'>
					<p className='mb-3 text-[12.5px] font-medium leading-[19px] text-muted-foreground'>
						{t("usage")}
					</p>
					{entitlementsQuery.isPending ? (
						<div className='grid gap-3 sm:grid-cols-2'>
							{Array.from({ length: 4 }, (_, index) => (
								<Skeleton key={index} className='h-9 w-full' />
							))}
						</div>
					) : entitlementsQuery.isError ? (
						<p role='alert' className='text-sm text-muted-foreground'>
							{t("usageFailed")}
						</p>
					) : usageFeatures.length > 0 ? (
						<ul className='grid gap-x-6 gap-y-3 sm:grid-cols-2'>
							{usageFeatures.map((feature) => (
								<UsageItem key={feature.code} feature={feature} />
							))}
						</ul>
					) : (
						<p className='text-sm text-muted-foreground'>{t("noLimits")}</p>
					)}
				</div>
			</section>

			<SettingsGroup title={t("subscription")}>
				<SettingsRow label={t("billingPeriod")}>
					<span className='text-[13.5px] text-muted-foreground'>
						{isFree
							? "—"
							: `${formatSettingsDate(subscription.currentPeriodStart, locale)} – ${formatSettingsDate(subscription.currentPeriodEnd, locale)}`}
					</span>
				</SettingsRow>
				<SettingsRow
					label={
						subscription.status === "PAST_DUE"
							? t("expiredOnLabel")
							: subscription.cancelAtPeriodEnd
								? t("endsOnLabel")
								: t("expiresOnLabel")
					}
				>
					<span className='text-[13.5px] text-muted-foreground'>
						{isFree ? "—" : formatSettingsDate(subscription.currentPeriodEnd, locale)}
					</span>
				</SettingsRow>
				<SettingsRow label={t("paymentMethod")}>
					<span className='flex items-center gap-1.5 text-[13.5px] text-muted-foreground'>
						{subscription.provider === "STRIPE" ? (
							<>
								<SiStripe aria-hidden className='size-4 text-[#635BFF]' />
								{t("cardStripe")}
							</>
						) : subscription.provider === "SEPAY" ? (
							t("bankSepay")
						) : (
							"—"
						)}
					</span>
				</SettingsRow>
				{canCancel && (
					<SettingsRow label={t("cancelPlan")}>
						<Button size='sm' variant='outline' onClick={() => setConfirmAction("cancel")}>
							{t("cancelPlan")}
						</Button>
					</SettingsRow>
				)}
			</SettingsGroup>

			<PaymentHistory workspaceId={workspaceId} />

			<AlertDialog
				open={confirmAction !== null}
				onOpenChange={(open) => {
					if (!open && !pendingMutation.isPending) setConfirmAction(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmAction === "resume" ? t("resumeTitle") : t("cancelTitle")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmAction === "resume"
								? t("resumeDescription", {
										plan: subscription.plan.name,
										date: formatSettingsDate(subscription.currentPeriodEnd, locale),
									})
								: t("cancelDescription", {
										plan: subscription.plan.name,
										date: formatSettingsDate(subscription.currentPeriodEnd, locale),
									})}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pendingMutation.isPending}>
							{confirmAction === "resume" ? t("notNow") : t("keepPlan")}
						</AlertDialogCancel>
						<Button
							variant={confirmAction === "resume" ? "default" : "destructive"}
							disabled={pendingMutation.isPending}
							onClick={confirm}
						>
							{pendingMutation.isPending
								? t("saving")
								: confirmAction === "resume"
									? t("resumePlan")
									: t("cancelPlan")}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
};

const ORDER_STATUS_STYLES: Record<PaymentOrderStatus, string> = {
	PAID: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
	PENDING: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
	FAILED: "bg-destructive/10 text-destructive",
	EXPIRED: "bg-muted text-muted-foreground",
	CANCELED: "bg-muted text-muted-foreground",
};

function PaymentHistory({ workspaceId }: { workspaceId: string }) {
	const t = useTranslations("settings.billing");
	const locale = useLocale();
	const { data: access } = useWorkspaceAccess(workspaceId);
	const canView = access?.permissions.includes("workspace.update") ?? false;
	const ordersQuery = useWorkspacePaymentOrders(workspaceId, canView);

	if (!canView) return null;

	return (
		<SettingsGroup title={t("paymentHistory")}>
			{ordersQuery.isPending ? (
				<div className='space-y-2 py-4'>
					{Array.from({ length: 3 }, (_, index) => (
						<Skeleton key={index} className='h-8 w-full' />
					))}
				</div>
			) : ordersQuery.isError ? (
				<p role='alert' className='py-4 text-sm text-muted-foreground'>
					{t("historyFailed")}
				</p>
			) : ordersQuery.data.length === 0 ? (
				<p className='py-4 text-sm text-muted-foreground'>
					{t("historyEmpty")}
				</p>
			) : (
				<div className='overflow-x-auto'>
					<table className='w-full text-[13px] leading-5 [&_tbody_tr:last-child]:border-b-0'>
						<thead>
							<tr className='h-11 text-left text-xs text-muted-foreground'>
								<th className='w-[140px] pr-4 font-medium'>{t("columns.date")}</th>
								<th className='pr-4 font-medium'>{t("columns.plan")}</th>
								<th className='w-[130px] pr-4 font-medium'>{t("columns.method")}</th>
								<th className='w-[130px] pr-4 font-medium'>{t("columns.amount")}</th>
								<th className='w-[90px] text-right font-medium'>{t("columns.status")}</th>
							</tr>
						</thead>
						<tbody>
							{ordersQuery.data.map((order) => {
								return (
									<tr key={order.id} className='h-11 border-b'>
										<td className='pr-4 whitespace-nowrap text-muted-foreground'>
											{formatSettingsDate(order.paidAt ?? order.createdAt, locale)}
										</td>
										<td className='pr-4'>
											{order.planName}
											<span>
												{" "}
												· {order.billingInterval === "YEARLY" ? t("yearly") : t("monthly")}
											</span>
										</td>
										<td className='pr-4 text-muted-foreground'>
											{order.provider === "STRIPE" ? t("card") : t("bankTransfer")}
										</td>
										<td className='pr-4 font-medium tabular-nums whitespace-nowrap'>
											{order.amount.toLocaleString(toIntlLocale(locale))} {order.currency}
											{order.creditAmount > 0 && (
												<span className='block text-xs font-normal text-muted-foreground'>
													{t("prorated", {
														amount: order.creditAmount.toLocaleString(toIntlLocale(locale)),
														currency: order.currency,
													})}
												</span>
											)}
										</td>
										<td className='text-right'>
											<span
												className={cn(
													"rounded-full px-2 py-0.5 text-[11.5px] font-medium leading-[17px]",
													ORDER_STATUS_STYLES[order.status],
												)}
											>
												{t(`orderStatuses.${order.status}`)}
											</span>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
		</SettingsGroup>
	);
}

export default BillingSection;
