"use client";

import { useTranslations } from "next-intl";
import {
	AuthCard,
	authInputClassName,
	authSubmitButtonClassName,
} from "./auth-card";
import { Button } from "@/shared/ui/button";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";
import { useResetPassword } from "../model/use-auth";
import { getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import z from "zod";

function ResetPasswordContent() {
	const t = useTranslations("auth");
	const errors = useTranslations("errors");
	const formSchema = z
		.object({
			password: z
				.string()
				.min(6, t("passwordMinReset"))
				.max(100, t("passwordMax")),
			confirmPassword: z.string(),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: t("passwordMismatch"),
			path: ["confirmPassword"],
		});
	const searchParams = useSearchParams();
	const token = searchParams.get("token");
	const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
	const [errorMsg, setErrorMsg] = useState("");
	const { mutate, isPending } = useResetPassword();

	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			password: "",
			confirmPassword: "",
		},
	});

	function onSubmit(data: z.infer<typeof formSchema>) {
		if (!token) return;
		mutate(
			{ token, newPassword: data.password },
			{
				onSuccess: () => setStatus("success"),
				onError: (err: unknown) => {
					setStatus("error");
					setErrorMsg(
						getTranslatedApiErrorMessage(
							err,
							errors,
							t("resetFallback"),
						),
					);
				},
			},
		);
	}

	// Invalid token state
	if (!token) {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive'>
						<XCircle className='size-[22px]' />
					</div>
				}
				title={t("invalidLink")}
				description={t("resetInvalid")}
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
						<Link href='/forgot-password'>{t("resendRequest")}</Link>
					</Button>
				</div>
			</AuthCard>
		);
	}

	if (status === "success") {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-success/10 text-success'>
						<CheckCircle2 className='size-[22px]' />
					</div>
				}
				title={t("passwordUpdated")}
				description={t("resetSuccess")}
			>
				<div className='pt-2'>
					<Button asChild className={authSubmitButtonClassName}>
						<Link href='/sign-in'>{t("signInNow")}</Link>
					</Button>
				</div>
			</AuthCard>
		);
	}

	return (
		<AuthCard
			title={t("resetTitle")}
			description={t("resetDescription")}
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
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className='flex flex-col gap-3.5'
			>
				<FieldGroup className='gap-3.5'>
					<Controller
						name='password'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='reset-password-new' className='text-[13px] font-medium text-foreground'>
									{t("newPassword")}
								</FieldLabel>
								<PasswordInput
									{...field}
									id='reset-password-new'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("enterNewPassword")}
									autoComplete='new-password'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>

					<Controller
						name='confirmPassword'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='reset-password-confirm' className='text-[13px] font-medium text-foreground'>
									{t("confirmPassword")}
								</FieldLabel>
								<PasswordInput
									{...field}
									id='reset-password-confirm'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("reenterPassword")}
									autoComplete='new-password'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</FieldGroup>

				{status === "error" && (
					<p className='rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs sm:text-sm text-destructive dark:border-destructive/30 dark:bg-destructive/10'>
						{errorMsg}
					</p>
				)}

				<div className='pt-1.5'>
					<Button
						type='submit'
						className={authSubmitButtonClassName}
						disabled={isPending}
					>
						{isPending ? (
							<div className='h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground' />
						) : (
							<span>{t("updatePassword")}</span>
						)}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}

export default function ResetPasswordPage() {
	return (
		<Suspense
			fallback={
				<div className='flex min-h-[200px] w-full items-center justify-center'>
					<div className='size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring' />
				</div>
			}
		>
			<ResetPasswordContent />
		</Suspense>
	);
}
