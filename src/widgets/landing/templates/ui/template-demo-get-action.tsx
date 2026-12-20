"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";

import {
	usePublicTemplate,
	useUsableTemplateVersions,
} from "@/entities/template/model/template.queries";
import {
	PurchaseUnderReviewError,
	useBuyTemplate,
} from "@/features/template-purchase/model/use-buy-template";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";

import { useTemplatePriceLabel } from "./template-card";

const ctaClass = "h-9 rounded-lg px-4 font-medium shadow-xs";

export function TemplateDemoGetAction({
	templateId,
	userId,
	detailHref,
}: {
	templateId: string;
	userId?: string;
	detailHref: string;
}) {
	const t = useTranslations("templateDemo");
	const tActions = useTranslations("marketplace.actions");
	const tPurchase = useTranslations("marketplace.purchase");
	const pathname = usePathname();
	const search = useSearchParams().toString();
	const priceLabel = useTemplatePriceLabel();
	const template = usePublicTemplate(templateId);
	const isPaid = template.data?.offer_type === "PAID";
	const usable = useUsableTemplateVersions(templateId, {
		userId,
		enabled: isPaid,
	});
	const { buy, isPending, error } = useBuyTemplate();

	useEffect(() => {
		if (!error) return;
		toast.error(
			error instanceof PurchaseUnderReviewError
				? tPurchase("underReview")
				: getApiErrorMessage(error, tPurchase("checkoutFailed")),
		);
	}, [error, tPurchase]);

	if (template.isPending || (isPaid && userId && usable.isPending)) {
		return (
			<Button size='sm' disabled className={ctaClass}>
				<Loader2 className='size-4 animate-spin' aria-hidden />
				{t("get")}
			</Button>
		);
	}

	if (!isPaid || !template.data) {
		return (
			<Button asChild size='sm' className={ctaClass}>
				<Link href={userId ? detailHref : "/sign-up"}>{t("get")}</Link>
			</Button>
		);
	}

	if (!userId) {
		const demoPath = search ? `${pathname}?${search}` : pathname;
		return (
			<Button asChild size='sm' className={ctaClass}>
				<Link href={`/sign-in?next=${encodeURIComponent(demoPath)}`}>
					{tActions("signInToBuy")}
				</Link>
			</Button>
		);
	}

	if (usable.data?.items.some((version) => version.is_current)) {
		return (
			<Button asChild size='sm' className={ctaClass}>
				<Link href={detailHref}>{tActions("useTemplate")}</Link>
			</Button>
		);
	}

	return (
		<Button
			size='sm'
			className={ctaClass}
			disabled={isPending}
			aria-busy={isPending}
			onClick={() => buy({ templateId, userId, returnPath: detailHref })}
		>
			{isPending && <Loader2 className='size-4 animate-spin' aria-hidden />}
			{isPending
				? tPurchase("redirecting")
				: tPurchase("buy", { price: priceLabel(template.data) })}
		</Button>
	);
}
