"use client";

import { useTranslations } from "next-intl";
import {
	AuthCard,
	authSubmitButtonClassName,
} from "./auth-card";
import { Button } from "@/shared/ui/button";
import { useVerifyEmail } from "../model/use-auth";
import { getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { ArrowLeft, CheckCircle2, Mail, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

function VerifyEmailContent() {
	const t = useTranslations("auth");
	const errors = useTranslations("errors");
	const searchParams = useSearchParams();
	const token = searchParams.get("token");
	const { mutate } = useVerifyEmail();
	const [status, setStatus] = useState<"loading" | "success" | "error">(
		"loading",
	);
	const [errorMsg, setErrorMsg] = useState("");
	const [signedIn, setSignedIn] = useState(false);
	const hasFetched = useRef(false);
	const currentStatus = token ? status : "check-email";

	useEffect(() => {
		if (!token) return;
		if (hasFetched.current) return;
		hasFetched.current = true;
		mutate(
			{ token },
			{
				onSuccess: (userData) => {
					setSignedIn(Boolean(userData));
					setStatus("success");
				},
				onError: (err: unknown) => {
					setStatus("error");
					setErrorMsg(
						getTranslatedApiErrorMessage(
							err,
							errors,
							t("verifyFallback"),
						),
					);
				},
			},
		);
	}, [token, mutate, t, errors]);

	if (currentStatus === "check-email") {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-accent-soft text-ring'>
						<Mail className='size-[22px]' />
					</div>
				}
				title={t("verifyTitle")}
				description={t("verifyInbox")}
				footer={
					<div className='flex justify-center w-full'>
						<Link
							href='/sign-in'
							className='inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground'
						>
							<ArrowLeft className='h-3.5 w-3.5' />
							{t("backSignIn")}
						</Link>
					</div>
				}
			>
				<p className='py-2 text-[13.5px] leading-5 text-muted-foreground'>
					{t("verifyBody")}
				</p>
			</AuthCard>
		);
	}

	if (currentStatus === "loading") {
		return (
			<AuthCard>
				<div className='flex flex-col items-center gap-4 py-8 text-center'>
					<div className='size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring' />
					<div className='space-y-1'>
						<h2 className='text-[15px] font-semibold text-foreground'>
							{t("verifying")}
						</h2>
						<p className='text-[13.5px] text-muted-foreground'>
							{t("pleaseWait")}
						</p>
					</div>
				</div>
			</AuthCard>
		);
	}

	if (currentStatus === "success") {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-success/10 text-success'>
						<CheckCircle2 className='size-[22px]' />
					</div>
				}
				title={t("verifySuccess")}
				description={
					signedIn
						? t("verifySuccessSignedInDescription")
						: t("verifySuccessDescription")
				}
			>
				<div className='pt-2'>
					<Button asChild className={authSubmitButtonClassName}>
						{signedIn ? (
							<Link href='/'>{t("openApp")}</Link>
						) : (
							<Link href='/sign-in'>{t("signInNow")}</Link>
						)}
					</Button>
				</div>
			</AuthCard>
		);
	}

	return (
		<AuthCard
			icon={
				<div className='flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive'>
					<XCircle className='size-[22px]' />
				</div>
			}
			title={t("verifyFailed")}
			description={errorMsg || t("verifyFallback")}
			footer={
				<div className='flex justify-center w-full'>
					<Link
						href='/sign-in'
						className='inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground'
					>
						<ArrowLeft className='h-3.5 w-3.5' />
						{t("backSignIn")}
					</Link>
				</div>
			}
		>
			<div className='pt-2'>
				<Button asChild className={authSubmitButtonClassName}>
					<Link href='/sign-in'>{t("backSignIn")}</Link>
				</Button>
			</div>
		</AuthCard>
	);
}

export default function VerifyEmailPage() {
	return (
		<Suspense
			fallback={
				<div className='flex min-h-[200px] w-full items-center justify-center'>
					<div className='size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring' />
				</div>
			}
		>
			<VerifyEmailContent />
		</Suspense>
	);
}
