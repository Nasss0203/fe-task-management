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
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { useLogin, useResendVerification } from "../model/use-auth";
import {
	getApiErrorCode,
	getTranslatedApiErrorMessage,
} from "@/shared/lib/api-error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSafeRedirectPath } from "@/shared/lib/safe-redirect";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { createSignInSchema } from "../model/sign-in.schema";
import z from "zod";

export default function SignIn() {
	const t = useTranslations("auth");
	const errors = useTranslations("errors");
	const router = useRouter();
	const formSchema = createSignInSchema(t);
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: "",
			password: "",
		},
	});

	const { mutate, isPending } = useLogin();
	const { mutate: resendVerify } = useResendVerification();

	function onSubmit(data: z.infer<typeof formSchema>) {
		mutate(data, {
			onSuccess: () => {
				// e.g. back to the template the user wanted to buy.
				const next = new URLSearchParams(window.location.search).get("next");
				router.push(getSafeRedirectPath(next, "/dashboard"));
			},
			onError: (err: unknown) => {
				const errorCode = getApiErrorCode(err);

				if (errorCode === "EMAIL_NOT_VERIFIED") {
					toast.error(t("notVerified"), {
						description:
							t("verifyInstructions"),
						action: {
							label: t("resendEmail"),
							onClick: () => {
								resendVerify(
									{ email: data.email },
									{
										onSuccess: () =>
											toast.success(t("emailResent"), {
												description:
													t("checkInbox"),
											}),
										onError: (error: unknown) =>
											toast.error(
												getTranslatedApiErrorMessage(error, errors, t("resendFailed"))
											),
									}
								);
							},
						},
					});
					return;
				}

				toast.error(t("signInFailed"), {
					description: getTranslatedApiErrorMessage(
						err,
						errors,
						t("invalidCredentials"),
					),
				});
			},
		});
	}

	return (
		<AuthCard
			title={t("signIn")}
			description={t("welcome")}
			alternateText={t("noAccount")}
			alternateHref='/sign-up'
			alternateLabel={t("signUp")}
			googleLabel={t("google")}
		>
			<form
				id='sign-in-form'
				onSubmit={form.handleSubmit(onSubmit)}
				className='flex flex-col gap-3.5'
			>
				<FieldGroup className='gap-3.5'>
					<Controller
						name='email'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='sign-in-email' className='text-[13px] font-medium text-foreground'>
									{t("emailOrUsername")}
								</FieldLabel>
								<Input
									{...field}
									id='sign-in-email'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("loginExample")}
									autoComplete='username'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>

					<Controller
						name='password'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<div className='flex items-center justify-between'>
									<FieldLabel htmlFor='sign-in-password' className='text-[13px] font-medium text-foreground'>
										{t("password")}
									</FieldLabel>
									<Link
										href='/forgot-password'
										className='text-[12.5px] text-muted-foreground transition-colors hover:text-foreground hover:underline'
									>
										{t("forgotLink")}
									</Link>
								</div>
								<PasswordInput
									{...field}
									id='sign-in-password'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("enterPassword")}
									autoComplete='current-password'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</FieldGroup>

				<div className='pt-1.5'>
					<Button
						type='submit'
						form='sign-in-form'
						className={authSubmitButtonClassName}
						disabled={isPending}
					>
						{isPending ? (
							<div className='h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground' />
						) : (
							<span>{t("signIn")}</span>
						)}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}
