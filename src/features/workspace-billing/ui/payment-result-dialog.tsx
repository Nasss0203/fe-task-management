"use client";

import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
	CheckCircle2,
	Clock3,
	HelpCircle,
	Loader2,
	RefreshCw,
	XCircle,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SiStripe } from "react-icons/si";

import { billingKeys } from "@/entities/billing/model/billing.queries";
import { workspaceKeys } from "@/entities/workspace/model/workspace.queries";
import apiClient from "@/shared/api/api-client";
import { formatMoney } from "@/shared/lib/currency";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

import {
	PAYMENT_RESULT_PARAM,
	useBillingDialog,
} from "../model/use-billing-dialog";

/** Params the payment provider appends to its return URL. */
const RETURN_PARAMS = [
	PAYMENT_RESULT_PARAM,
	"paymentOrderId",
	"workspaceId",
	"status",
	"session_id",
];

type ReturnInfo = {
	paymentOrderId: string | null;
	workspaceId: string | null;
	returnStatus: string | null;
};

type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "CANCELED";

interface PaymentOrder {
	paymentOrderId: string;
	workspaceId: string;
	planPriceId: string;
	orderCode: string;
	provider: "STRIPE";
	amount: number;
	currency: string;
	status: PaymentStatus;
	expiresAt: string | null;
}

type ViewState =
	| "loading"
	| "pending"
	| "success"
	| "failed"
	| "expired"
	| "canceled"
	| "unknown";

type PaymentError = "invalid" | "forbidden" | "notFound" | "failed";

const appearances = {
	loading: {
		icon: Loader2,
		color: "bg-secondary text-muted-foreground",
	},
	pending: {
		icon: Clock3,
		color: "bg-amber-500/10 text-amber-500",
	},
	success: {
		icon: CheckCircle2,
		color: "bg-emerald-500/10 text-emerald-500",
	},
	failed: {
		icon: XCircle,
		color: "bg-red-500/10 text-red-500",
	},
	expired: {
		icon: Clock3,
		color: "bg-amber-500/10 text-amber-500",
	},
	canceled: {
		icon: XCircle,
		color: "bg-muted text-muted-foreground",
	},
	unknown: {
		icon: HelpCircle,
		color: "bg-secondary text-muted-foreground",
	},
} as const;

function getView(status: PaymentStatus): ViewState {
	switch (status) {
		case "PAID":
			return "success";
		case "FAILED":
			return "failed";
		case "EXPIRED":
			return "expired";
		case "CANCELED":
			return "canceled";
		case "PENDING":
			return "pending";
		default:
			return "unknown";
	}
}

/**
 * Shows the result of a payment the user just returned from, over the
 * workspace. Opened by /billing/payment-result redirecting to
 * /dashboard?paymentResult=1&... .
 */
export function PaymentResultDialog() {
	// Driven by the URL: the dashboard layout stays mounted while
	// /billing/payment-result redirects here, so reading it once on mount
	// missed the redirect and only showed the dialog after a reload.
	const searchParams = useSearchParams();
	const setBillingOpen = useBillingDialog((state) => state.setOpen);

	const info: ReturnInfo | null =
		searchParams.get(PAYMENT_RESULT_PARAM) === "1"
			? {
					paymentOrderId: searchParams.get("paymentOrderId"),
					workspaceId: searchParams.get("workspaceId"),
					returnStatus: searchParams.get("status"),
				}
			: null;

	const close = () => {
		// Drop only the provider params; Next syncs replaceState into
		// useSearchParams, which closes the dialog and keeps it closed.
		const url = new URL(window.location.href);
		for (const key of RETURN_PARAMS) url.searchParams.delete(key);
		window.history.replaceState(null, "", url.pathname + url.search + url.hash);
	};

	return (
		<Dialog open={info !== null} onOpenChange={(open) => !open && close()}>
			<DialogContent
				aria-describedby={undefined}
				className='max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg'
			>
				{info && (
					<PaymentResult
						{...info}
						onClose={close}
						onChoosePlan={() => {
							close();
							setBillingOpen(true);
						}}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}

function PaymentResult({
	paymentOrderId,
	workspaceId,
	returnStatus,
	onClose,
	onChoosePlan,
}: ReturnInfo & { onClose: () => void; onChoosePlan: () => void }) {
	const t = useTranslations("billing.paymentResult");
	const locale = useLocale();
	const queryClient = useQueryClient();
	const [order, setOrder] = useState<PaymentOrder | null>(null);
	const [view, setView] = useState<ViewState>("loading");
	const [error, setError] = useState<PaymentError | null>(null);
	const [checking, setChecking] = useState(false);
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		let disposed = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const controller = new AbortController();
		let checks = 0;

		setOrder(null);
		setError(null);

		const uuidPattern =
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

		if (
			!paymentOrderId ||
			!workspaceId ||
			!uuidPattern.test(paymentOrderId) ||
			!uuidPattern.test(workspaceId)
		) {
			setView("unknown");
			setChecking(false);
			setError("invalid");
			return;
		}

		setView("loading");
		setChecking(true);

		async function checkPayment() {
			try {
				checks += 1;

				const response = await apiClient.post<{
					data: PaymentOrder;
				}>(
					"/billing/payment-status",
					{ paymentOrderId, workspaceId },
					{ signal: controller.signal },
				);

				if (disposed) return;

				const result = response.data.data;

				if (
					result.paymentOrderId !== paymentOrderId ||
					result.workspaceId !== workspaceId
				) {
					throw new Error("Payment order mismatch.");
				}

				setOrder(result);
				setView(getView(result.status));

				if (result.status === "PAID") {
					void queryClient.invalidateQueries({
						queryKey: billingKeys.workspaceSubscription(result.workspaceId),
					});
					void queryClient.invalidateQueries({
						queryKey: workspaceKeys.all,
						exact: true,
					});
				}

				if (result.status === "PENDING" && checks < 20) {
					timer = setTimeout(() => void checkPayment(), 3000);
				} else {
					setChecking(false);
				}
			} catch (cause: unknown) {
				if (disposed) return;

				setView("unknown");
				setChecking(false);

				if (isAxiosError(cause) && cause.response?.status === 403) {
					setError("forbidden");
				} else if (isAxiosError(cause) && cause.response?.status === 404) {
					setError("notFound");
				} else {
					setError("failed");
				}
			}
		}

		void checkPayment();

		return () => {
			disposed = true;
			controller.abort();
			if (timer) clearTimeout(timer);
		};
	}, [paymentOrderId, workspaceId, attempt, queryClient]);

	const appearance = appearances[view];
	const Icon = appearance.icon;
	const canRetry =
		Boolean(paymentOrderId && workspaceId) &&
		!checking &&
		(view === "pending" || view === "unknown");

	const amount = order
		? formatMoney(order.amount, order.currency, locale)
		: null;

	return (
		<div aria-busy={checking}>
			<DialogHeader className='border-b px-6 py-4 text-left'>
				<DialogTitle className='text-base'>{t("title")}</DialogTitle>
			</DialogHeader>

			<div className='px-6 py-7'>
				<div aria-live='polite' className='text-center'>
					<div
						className={cn(
							"mx-auto flex size-12 items-center justify-center rounded-xl border border-border/60",
							appearance.color,
						)}
					>
						<Icon
							aria-hidden='true'
							className={cn("size-6", view === "loading" && "animate-spin")}
						/>
					</div>
					<h2 className='mt-4 text-lg font-semibold'>{t(`views.${view}.title`)}</h2>
					<p className='mt-1.5 text-sm leading-6 text-muted-foreground'>
						{t(`views.${view}.description`)}
					</p>
				</div>

				{view === "pending" &&
					["cancelled", "canceled", "error"].includes(returnStatus ?? "") && (
						<p className='mt-4 rounded-lg bg-muted p-3 text-sm'>
							{t("returned")}
						</p>
					)}

				{error && (
					<p role='alert' className='mt-4 rounded-lg bg-muted p-3 text-sm'>
						{t(`errors.${error}`)}
					</p>
				)}

				{order && (
					<dl className='mt-6 space-y-3 rounded-xl border bg-muted/30 p-4 text-sm'>
						<div className='flex items-start justify-between gap-4'>
							<dt className='shrink-0 text-muted-foreground'>{t("orderCode")}</dt>
							<dd className='break-all text-right font-medium'>
								{order.orderCode}
							</dd>
						</div>
						<div className='flex justify-between gap-4'>
							<dt className='text-muted-foreground'>{t("amount")}</dt>
							<dd className='font-semibold'>{amount}</dd>
						</div>
						<div className='flex justify-between gap-4'>
							<dt className='text-muted-foreground'>{t("method")}</dt>
							<dd className='flex items-center gap-1.5'>
								{order.provider === "STRIPE" ? (
									<>
										<SiStripe aria-hidden className='size-4 text-[#635BFF]' />
										{t("card")}
									</>
								) : (
									"—"
								)}
							</dd>
						</div>
					</dl>
				)}

				{view === "pending" && (
					<p className='mt-4 text-center text-xs text-muted-foreground'>
						{checking
							? t("autoChecking")
							: t("notConfirmed")}
					</p>
				)}

				<div className='mt-6 flex flex-col gap-2'>
					{canRetry && (
						<Button
							type='button'
							variant='outline'
							onClick={() => setAttempt((value) => value + 1)}
						>
							<RefreshCw className='size-4' />
							{t("checkAgain")}
						</Button>
					)}
					<Button type='button' onClick={onClose}>
						{t("continue")}
					</Button>
					{view !== "success" && (
						<Button type='button' variant='ghost' onClick={onChoosePlan}>
							{t("viewPlans")}
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}
