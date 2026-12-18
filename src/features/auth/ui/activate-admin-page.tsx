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
import { useActivateAdmin, useVerifyActivationToken } from "../model/use-auth";
import { getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

function adminSignInUrl() {
	const adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL?.replace(/\/+$/, "");
	return adminUrl ? `${adminUrl}/login` : "/sign-in";
}

function ActivateAdminContent() {
	const t = useTranslations("auth");
	const errors = useTranslations("errors");
	const formSchema = z
		.object({
			password: z
				.string()
				.min(8, t("passwordMinAdmin"))
				.max(100, t("passwordMax"))
				.regex(/[a-z]/, t("passwordLower"))
				.regex(/[A-Z]/, t("passwordUpper"))
				.regex(/[0-9]/, t("passwordNumber"))
				.regex(/[^a-zA-Z0-9]/, t("passwordSpecial")),
			confirmPassword: z.string(),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: t("passwordMismatch"),
			path: ["confirmPassword"],
		});
	const searchParams = useSearchParams();
	const token = searchParams.get("token") || "";
	const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
	const [errorMsg, setErrorMsg] = useState("");

	// Query to check token validity on mount
	const {
		data: activationData,
		isLoading,
		isError,
	} = useVerifyActivationToken(token);
	const { mutate: activateAdmin, isPending } = useActivateAdmin();

	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			password: "",
			confirmPassword: "",
		},
	});

	function onSubmit(data: z.infer<typeof formSchema>) {
		if (!token) return;
		activateAdmin(
			{ token, password: data.password },
			{
				onSuccess: () => {
					setStatus("success");
					toast.success(t("activateToast"));
				},
				onError: (err: unknown) => {
					setStatus("error");
					setErrorMsg(
						getTranslatedApiErrorMessage(
							err,
							errors,
							t("activateFallback"),
						),
					);
				},
			},
		);
	}

	// Loading state while verifying token
	if (isLoading) {
		return (
			<div className='flex min-h-[200px] w-full items-center justify-center'>
				<div className='size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring' />
			</div>
		);
	}

	// Invalid token state (from backend query validation)
	if (!token || isError || !activationData) {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive'>
						<XCircle className='size-[22px]' />
					</div>
				}
				title={t("invalidLink")}
				description={t("activateInvalid")}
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

	if (status === "success") {
		return (
			<AuthCard
				icon={
					<div className='flex size-12 items-center justify-center rounded-full bg-success/10 text-success'>
						<CheckCircle2 className='size-[22px]' />
					</div>
				}
				title={t("activateSuccess")}
				description={t("activateSuccessDescription")}
			>
				<div className='pt-2'>
					<Button asChild className={authSubmitButtonClassName}>
						<a href={adminSignInUrl()}>{t("openAdmin")}</a>
					</Button>
				</div>
			</AuthCard>
		);
	}

	return (
		<AuthCard
			title={t("activateTitle")}
			description={t("activateDescription", { username: activationData.username, email: activationData.email })}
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
								<FieldLabel htmlFor='activation-password' className='text-[13px] font-medium text-foreground'>
									{t("newPassword")}
								</FieldLabel>
								<PasswordInput
									{...field}
									id='activation-password'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("enterNewPassword")}
									autoComplete='new-password'
								/>
								{fieldState.invalid ? (
									<FieldError errors={[fieldState.error]} />
								) : (
									<p className='mt-0.5 text-xs leading-[18px] text-muted-foreground'>
										{t("passwordRequirements")}
									</p>
								)}
							</Field>
						)}
					/>

					<Controller
						name='confirmPassword'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='activation-confirm' className='text-[13px] font-medium text-foreground'>
									{t("confirmPassword")}
								</FieldLabel>
								<PasswordInput
									{...field}
									id='activation-confirm'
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
							<span>{t("activateSubmit")}</span>
						)}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}

export default function ActivateAdminPage() {
	return (
		<Suspense
			fallback={
				<div className='flex min-h-[200px] w-full items-center justify-center'>
					<div className='size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring' />
				</div>
			}
		>
			<ActivateAdminContent />
		</Suspense>
	);
}
