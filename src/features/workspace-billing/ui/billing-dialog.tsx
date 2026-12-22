"use client";

import { isAxiosError } from "axios";
import {
	Check,
	ChevronRight,
	Loader2,
	Minus,
	RotateCw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { SiStripe } from "react-icons/si";
import { toast } from "sonner";

import {
	createBillingCheckout,
	navigateToBillingCheckout,
} from "@/entities/billing/api/billing.api";
import {
	getPlanDescription,
	getYearlySavings,
	sortPlanFeatures,
} from "@/entities/billing/lib/plan-display";
import {
	useBillingPlans,
	useCheckoutQuotes,
} from "@/entities/billing/model/billing.queries";
import type {
	BillingFeature,
	BillingInterval,
	BillingPlan,
	BillingPrice,
	CheckoutQuote,
	WorkspaceSubscription,
} from "@/entities/billing/model/billing.types";
import { formatMoney } from "@/shared/lib/currency";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";

import { addBillingPeriod } from "../lib/billing-period";
import { formatMegabytes } from "../lib/plan-limit";
import {
	BILLING_DIALOG_PARAM,
	useBillingDialog,
} from "../model/use-billing-dialog";

const HIDDEN_FEATURE_CODES = new Set(["AI_REQUESTS_MONTHLY"]);

function priceFor(
	plan: BillingPlan,
	interval: BillingInterval,
): BillingPrice | undefined {
	return plan.prices.find((price) => price.billingInterval === interval);
}

type BillingTranslator = ReturnType<typeof useTranslations<"billing.dialog">>;

function formatPeriodDate(date: Date, locale: string): string {
	return date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-GB", {
		day: locale === "vi" ? "2-digit" : "numeric",
		month: locale === "vi" ? "2-digit" : "short",
		year: "numeric",
		timeZone: "Asia/Ho_Chi_Minh",
	});
}

function formatFeature(feature: BillingFeature, t: BillingTranslator): string {
	const value = feature.value;

	switch (feature.code) {
		case "MAX_MEMBERS":
		case "MAX_TEAMSPACES":
			return t(`features.${feature.code}`, { value: String(value) });
		case "MAX_STORAGE_MB":
		case "MAX_FILE_SIZE_MB":
			return t(`features.${feature.code}`, {
				value: formatMegabytes(Number(value)),
			});
		case "PUBLIC_PAGE":
			return value ? t("features.publicPage") : t("features.noPublicPage");
		default:
			return `${feature.name}: ${
				typeof value === "boolean" ? (value ? t("yes") : t("no")) : value
			}`;
	}
}

function blockedMessage(
	blocked: NonNullable<CheckoutQuote["blocked"]>,
	t: BillingTranslator,
	locale: string,
): string {
	const date = formatPeriodDate(new Date(blocked.availableFrom), locale);
	return blocked.code === "PLAN_DOWNGRADE_NOT_ALLOWED"
		? t("downgradeBlocked", { date })
		: t("creditBlocked", { date });
}

function getErrorMessage(
	error: unknown,
	t: BillingTranslator,
	locale: string,
): string {
	if (
		isAxiosError<{
			message?: string | string[];
			code?: string;
			details?: { availableFrom?: string };
		}>(error)
	) {
		const data = error.response?.data;
		if (
			(data?.code === "PLAN_DOWNGRADE_NOT_ALLOWED" ||
				data?.code === "PLAN_CHANGE_CREDIT_TOO_HIGH") &&
			data.details?.availableFrom
		) {
			return blockedMessage(
				{
					code: data.code,
					availableFrom: data.details.availableFrom,
				},
				t,
				locale,
			);
		}
		if (data?.code === "CHECKOUT_PAYMENT_PROCESSING") {
			return t("paymentProcessing");
		}
		const message = data?.message;
		if (Array.isArray(message)) return message.join(", ");
		if (message) return message;
	}
	return isAxiosError(error) ? error.message : t("checkoutFailed");
}

const INTERVALS = ["MONTHLY", "YEARLY"] as const;

interface BillingDialogProps {
	workspaceId: string;
	workspaceName: string;
	/** The workspace's subscription, to mark the current plan and show renewal dates. */
	subscription?: WorkspaceSubscription;
}

/** Plans and checkout for one workspace, in a dialog (replaces the /billing page). */
export function BillingDialog({
	workspaceId,
	workspaceName,
	subscription,
}: BillingDialogProps) {
	const t = useTranslations("billing.dialog");
	const open = useBillingDialog((state) => state.open);
	const setOpen = useBillingDialog((state) => state.setOpen);
	const [busy, setBusy] = useState(false);

	// Links such as /pricing and the payment result page open the dialog via ?upgrade=1.
	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.get(BILLING_DIALOG_PARAM) !== "1") return;
		url.searchParams.delete(BILLING_DIALOG_PARAM);
		window.history.replaceState(null, "", url.pathname + url.search + url.hash);
		setOpen(true);
	}, [setOpen]);

	return (
		<Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
			<DialogContent className='flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl'>
				<DialogHeader className='gap-1 border-b px-6 py-5 text-left'>
					<DialogTitle className='text-xl'>{t("title")}</DialogTitle>
					<DialogDescription>
						{t.rich("description", {
							name: (chunks) => (
								<span className='font-medium text-foreground'>{chunks}</span>
							),
							workspace: workspaceName,
						})}
					</DialogDescription>
				</DialogHeader>
				{/* Mounted only while open, so plans are fetched on demand. */}
				{open && (
					<BillingPlans
						workspaceId={workspaceId}
						subscription={subscription}
						onBusyChange={setBusy}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}

function BillingPlans({
	workspaceId,
	subscription,
	onBusyChange,
}: Omit<BillingDialogProps, "workspaceName"> & {
	onBusyChange: (busy: boolean) => void;
}) {
	const t = useTranslations("billing.dialog");
	const tBilling = useTranslations("billing");
	const tDescription = useTranslations("billing.planDescriptions");
	const locale = useLocale();
	const [interval, setInterval] = useState<BillingInterval>("MONTHLY");
	const [openedAt] = useState(Date.now);
	const currentPlanCode = subscription?.plan.code;
	const renewFrom =
		subscription &&
		currentPlanCode !== "FREE" &&
		subscription.currentPeriodEnd &&
		subscription.accessEndsAt &&
		new Date(subscription.accessEndsAt).getTime() > openedAt
			? new Date(subscription.currentPeriodEnd)
			: null;
	const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);
	// Blocks double clicks before React re-renders the disabled state.
	const checkoutLock = useRef(false);
	const { data, isPending, isError, refetch } = useBillingPlans();
	const canChangePlan =
		subscription?.status === "ACTIVE" && currentPlanCode !== "FREE";
	const quotePriceIds = canChangePlan
		? (data?.items ?? []).flatMap((plan) => {
				if (plan.code === "FREE" || plan.code === currentPlanCode) return [];
				const price = priceFor(plan, interval);
				return price ? [price.id] : [];
			})
		: [];
	const quoteByPriceId = new Map(
		useCheckoutQuotes(workspaceId, quotePriceIds).flatMap((result) =>
			result.data ? [[result.data.planPriceId, result.data] as const] : [],
		),
	);

	async function handleCheckout(price: BillingPrice) {
		if (checkoutLock.current) return;
		checkoutLock.current = true;
		setLoadingPriceId(price.id);
		onBusyChange(true);

		try {
			const checkout = await createBillingCheckout({
				workspaceId,
				planPriceId: price.id,
			});
			navigateToBillingCheckout(checkout);
			// Keep the lock while the browser leaves for the payment page.
		} catch (error: unknown) {
			toast.error(getErrorMessage(error, t, locale));
			checkoutLock.current = false;
			setLoadingPriceId(null);
			onBusyChange(false);
		}
	}

	return (
		<div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5'>
			<div className='flex'>
				<div
					role='group'
					aria-label={t("period")}
					className='inline-flex rounded-lg bg-muted p-0.5'
				>
					{INTERVALS.map((value) => (
						<button
							key={value}
							type='button'
							aria-pressed={interval === value}
							disabled={loadingPriceId !== null}
							onClick={() => setInterval(value)}
							className={cn(
								"h-8 rounded-md px-4 text-sm font-medium transition-colors disabled:opacity-50",
								interval === value
									? "bg-background text-foreground shadow-xs"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							{t(`intervals.${value}`)}
						</button>
					))}
				</div>
			</div>

			{isPending ? (
				<div className='grid gap-4 lg:grid-cols-3'>
					{Array.from({ length: 3 }, (_, index) => (
						<Skeleton key={index} className='h-80 rounded-xl' />
					))}
				</div>
			) : isError ? (
				<div
					role='alert'
					className='flex flex-col items-center gap-3 rounded-xl border py-12 text-center'
				>
					<p className='text-sm text-muted-foreground'>
						{t("loadFailed")}
					</p>
					<Button variant='outline' size='sm' onClick={() => void refetch()}>
						<RotateCw className='size-3.5' />
						{t("tryAgain")}
					</Button>
				</div>
			) : (
				<div className='grid gap-4 lg:grid-cols-3'>
					{data?.items.map((plan) => {
						const price = priceFor(plan, interval);
						const isFree = plan.code === "FREE";
						const isCurrent = plan.code === currentPlanCode;
						const quote = price ? quoteByPriceId.get(price.id) : undefined;
						const hasCredit = Boolean(quote && quote.creditAmount > 0);
						const savings = getYearlySavings(plan, price);
						const isLoading = price !== undefined && loadingPriceId === price.id;

						return (
							<section
								key={plan.id}
								aria-label={plan.name}
								className={cn(
									"flex flex-col rounded-xl border bg-card p-5",
									isCurrent && "border-foreground",
								)}
							>
								<div className='flex items-center justify-between gap-2'>
									<h3 className='text-lg font-semibold'>{plan.name}</h3>
									{isCurrent && (
										<span className='rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-foreground'>
											{t("current")}
										</span>
									)}
								</div>
								<p className='mt-1 text-sm text-muted-foreground'>
									{getPlanDescription(plan, tDescription)}
								</p>

								<p className='mt-4 flex items-baseline gap-1'>
									<span
										className={cn(
											"text-2xl font-semibold tracking-tight",
											hasCredit && "text-muted-foreground line-through",
										)}
									>
										{isFree
											? t("free")
											: price
												? formatMoney(price.amount, price.currency, locale)
												: "—"}
									</span>
									{!isFree && price && (
										<span className='text-sm text-muted-foreground'>
											{interval === "MONTHLY" ? t("perMonth") : t("perYear")}
										</span>
									)}
								</p>
								{!isFree && price && savings > 0 && (
									<p className='mt-1 text-sm font-medium text-emerald-600 dark:text-emerald-400'>
										{tBilling("yearlySavings", {
											amount: formatMoney(savings, price.currency, locale),
										})}
									</p>
								)}
								{quote && hasCredit && (
									<p className='mt-1 text-sm'>
										{t.rich("credit", {
											credit: formatMoney(
												quote.creditAmount,
												quote.currency,
												locale,
											),
											total: formatMoney(quote.amount, quote.currency, locale),
											amount: (chunks) => (
												<span className='font-semibold'>{chunks}</span>
											),
										})}
									</p>
								)}

								<ul className='my-5 flex flex-col gap-2 text-sm'>
									{sortPlanFeatures(plan.features)
										.filter((feature) => !HIDDEN_FEATURE_CODES.has(feature.code))
										.map((feature) => {
											const included = feature.value !== false;
											const Icon = included ? Check : Minus;
											return (
												<li
													key={feature.id}
													className={cn("flex gap-2", !included && "text-muted-foreground")}
												>
													<Icon
														aria-hidden
														className={cn(
															"mt-0.5 size-4 shrink-0",
															included ? "text-emerald-500" : "text-muted-foreground",
														)}
													/>
													{formatFeature(feature, t)}
												</li>
											);
										})}
								</ul>

								<div className='mt-auto flex flex-col gap-2'>
									{isFree ? (
										<p className='rounded-lg bg-muted px-3 py-2.5 text-center text-sm text-muted-foreground'>
											{t("freeNote")}
										</p>
									) : !price ? (
										<p className='text-sm text-muted-foreground'>
											{t("noPrice")}
										</p>
									) : (
										<>
											{isCurrent && renewFrom && (
												<p className='rounded-lg bg-muted px-3 py-2.5 text-sm'>
													{t("renewal", {
														date: formatPeriodDate(
															addBillingPeriod(renewFrom, interval),
															locale,
														),
													})}
												</p>
											)}
											{quote?.blocked && (
												<p className='rounded-lg bg-muted px-3 py-2.5 text-sm'>
													{blockedMessage(quote.blocked, t, locale)}
												</p>
											)}
											<p className='text-xs font-medium text-muted-foreground'>
												{t("payWith")}
											</p>
											<button
												type='button'
												disabled={loadingPriceId !== null || Boolean(quote?.blocked)}
												onClick={() => void handleCheckout(price)}
												className='group flex h-14 w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors hover:border-foreground/30 hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-50'
											>
												<span className='flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground'>
													{isLoading ? (
														<Loader2 className='size-4 animate-spin' />
													) : (
														<SiStripe aria-hidden className='size-4 text-[#635BFF]' />
													)}
												</span>
												<span className='min-w-0 flex-1'>
													<span className='block truncate text-sm font-medium'>
														{isLoading ? t("redirecting") : t("methods.STRIPE")}
													</span>
													<span className='block truncate text-xs text-muted-foreground'>
														Stripe
													</span>
												</span>
												<ChevronRight
													aria-hidden
													className='size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5'
												/>
											</button>
										</>
									)}
								</div>
							</section>
						);
					})}
				</div>
			)}
		</div>
	);
}
