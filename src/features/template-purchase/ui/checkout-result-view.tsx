"use client";

import { useTranslations } from "next-intl";
import {
	AlertTriangle,
	CheckCircle2,
	Clock,
	Loader2,
	XCircle,
	type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { useUser } from "@/features/auth";
import { Button } from "@/shared/ui/button";

import { useCheckoutResult } from "../model/use-checkout-result";

interface CheckoutResultViewProps {
	purchaseId: string | null;
	/** Which Stripe return URL the buyer came back through. */
	outcome: "success" | "cancelled";
}

export function CheckoutResultView({
	purchaseId,
	outcome,
}: CheckoutResultViewProps) {
	const t = useTranslations("marketplace.checkout");
	const { user, isBootstrapped, isAuthenticated } = useUser();
	const result = useCheckoutResult(purchaseId, user?.id, {
		poll: outcome === "success",
	});

	if (isBootstrapped && !isAuthenticated) {
		const here =
			typeof window === "undefined"
				? "/templates"
				: window.location.pathname + window.location.search;
		return (
			<ResultCard icon={Clock} title={t("signInTitle")}>
				<p>{t("signInText")}</p>
				<Actions>
					<Button asChild>
						<Link href={`/sign-in?next=${encodeURIComponent(here)}`}>{t("signIn")}</Link>
					</Button>
				</Actions>
			</ResultCard>
		);
	}

	const libraryLink = (
		<Button asChild variant='outline'>
			<Link href='/dashboard/templates/library'>{t("myTemplates")}</Link>
		</Button>
	);

	switch (result.kind) {
		case "loading":
			return (
				<ResultCard icon={Loader2} spin title={t("checking")}>
					<p>{t("moment")}</p>
				</ResultCard>
			);
		case "invalid":
			return (
				<ResultCard icon={AlertTriangle} title={t("badLink")}>
					<p>
						{t("badLinkText")}
					</p>
					<Actions>{libraryLink}</Actions>
				</ResultCard>
			);
		case "error":
			return (
				<ResultCard icon={AlertTriangle} title={t("checkFailed")}>
					<p>{t("retryLater")}</p>
					<Actions>
						<Button onClick={result.retry}>{t("tryAgain")}</Button>
						<BackToTemplate href={result.returnPath} />
					</Actions>
				</ResultCard>
			);
		case "timeout":
			return (
				<ResultCard icon={Clock} title={t("slow")}>
					<p>
						{t("slowText")}
					</p>
					<Actions>
						<Button onClick={result.retry}>{t("checkAgain")}</Button>
						<BackToTemplate href={result.returnPath} />
					</Actions>
				</ResultCard>
			);
	}

	const back = <BackToTemplate href={result.returnPath} />;

	switch (result.purchase.status) {
		case "PAID":
			return (
				<ResultCard icon={CheckCircle2} tone='success' title={t("success")}>
					<p>{t("successText")}</p>
					<Actions>
						<Button asChild>
							<Link href={result.returnPath}>{t("useTemplate")}</Link>
						</Button>
					</Actions>
				</ResultCard>
			);
		case "PENDING":
			return outcome === "cancelled" ? (
				<ResultCard icon={XCircle} title={t("cancelled")}>
					<p>{t("cancelledText")}</p>
					<Actions>{back}</Actions>
				</ResultCard>
			) : (
				<ResultCard icon={Loader2} spin title={t("confirming")}>
					<p>{t("confirmingText")}</p>
				</ResultCard>
			);
		case "EXPIRED":
			return (
				<ResultCard icon={Clock} title={t("expired")}>
					<p>{t("expiredText")}</p>
					<Actions>{back}</Actions>
				</ResultCard>
			);
		case "RECONCILIATION_REQUIRED":
			return (
				<ResultCard icon={AlertTriangle} tone='warning' title={t("review")}>
					<p>
						{t("reviewText")}
					</p>
					<Actions>{back}</Actions>
				</ResultCard>
			);
		case "REFUNDED":
			return (
				<ResultCard icon={XCircle} title={t("refunded")}>
					<p>{t("refundedText")}</p>
					<Actions>{back}</Actions>
				</ResultCard>
			);
		case "FAILED":
			return (
				<ResultCard icon={XCircle} tone='destructive' title={t("failed")}>
					<p>{t("failedText")}</p>
					<Actions>{back}</Actions>
				</ResultCard>
			);
	}
}

const toneClass = {
	default: "text-muted-foreground",
	success: "text-emerald-500",
	warning: "text-amber-500",
	destructive: "text-destructive",
} as const;

function ResultCard({
	icon: Icon,
	title,
	tone = "default",
	spin = false,
	children,
}: {
	icon: LucideIcon;
	title: string;
	tone?: keyof typeof toneClass;
	spin?: boolean;
	children: ReactNode;
}) {
	return (
		<section className='mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-4 py-16 text-center'>
			<div
				role='status'
				aria-live='polite'
				className='flex w-full flex-col items-center gap-3 rounded-xl border border-border bg-card p-8 text-sm text-muted-foreground'
			>
				<Icon
					className={`size-8 ${toneClass[tone]} ${spin ? "animate-spin" : ""}`}
					aria-hidden
				/>
				<h1 className='text-lg font-semibold text-foreground'>{title}</h1>
				{children}
			</div>
		</section>
	);
}

function Actions({ children }: { children: ReactNode }) {
	return (
		<div className='mt-2 flex w-full flex-col justify-center gap-2 sm:flex-row'>
			{children}
		</div>
	);
}

function BackToTemplate({ href }: { href: string }) {
	const t = useTranslations("marketplace.checkout");
	return (
		<Button asChild variant='outline'>
			<Link href={href}>{t("back")}</Link>
		</Button>
	);
}
