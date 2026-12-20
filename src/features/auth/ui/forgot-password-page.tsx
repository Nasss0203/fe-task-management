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
import { useForgotPassword } from "../model/use-auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import z from "zod";

export default function ForgotPasswordPage() {
	const t = useTranslations("auth");
	const formSchema = z.object({
		email: z.string().email(t("invalidEmailShort")).min(5, t("emailMin")).max(100, t("emailMax100")),
	});
	const [isSubmitted, setIsSubmitted] = useState(false);
	const { mutate, isPending } = useForgotPassword();

	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: "",
		},
	});

	function onSubmit(data: z.infer<typeof formSchema>) {
		mutate(data, {
			onSuccess: () => setIsSubmitted(true),
			onError: () => setIsSubmitted(true),
		});
	}

	return (
		<AuthCard
			icon={
				<div className='flex size-12 items-center justify-center rounded-full bg-accent-soft text-ring'>
					<Mail className='size-[22px]' />
				</div>
			}
			title={t("forgotTitle")}
			description={t("forgotDescription")}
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
			{isSubmitted ? (
				<div className='flex flex-col gap-4 py-1'>
					<div className='rounded-xl border border-border bg-muted/40 p-4'>
						<div className='flex items-start gap-3'>
							<div className='flex size-9 shrink-0 items-center justify-center rounded-full bg-success/10 text-success'>
								<CheckCircle2 className='size-[18px]' />
							</div>
							<div>
								<h2 className='text-[15px] font-semibold text-foreground'>
									{t("requestReceived")}
								</h2>
								<p className='mt-1 text-[13px] leading-5 text-muted-foreground'>
									{t("requestDescription")}
								</p>
							</div>
						</div>
					</div>

					<div className='grid gap-2.5 sm:grid-cols-2 pt-1'>
						<Button
							type='button'
							variant='outline'
							className='h-11 rounded-xl border border-input bg-background text-sm font-medium shadow-none transition-colors hover:bg-accent'
							onClick={() => {
								form.reset();
								setIsSubmitted(false);
							}}
						>
							{t("anotherEmail")}
						</Button>
						<Button asChild className={authSubmitButtonClassName}>
							<Link href='/sign-in'>{t("signIn")}</Link>
						</Button>
					</div>
				</div>
			) : (
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className='flex flex-col gap-3.5'
				>
					<FieldGroup className='gap-3.5'>
						<Controller
							name='email'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid} className='gap-1.5'>
									<FieldLabel htmlFor='forgot-password-email' className='text-[13px] font-medium text-foreground'>
										{t("email")}
									</FieldLabel>
									<Input
										{...field}
										id='forgot-password-email'
										type='email'
										aria-invalid={fieldState.invalid}
										className={authInputClassName}
										placeholder={t("enterEmail")}
										autoComplete='email'
									/>
									{fieldState.invalid && (
										<FieldError
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
					</FieldGroup>

					<div className='pt-1.5'>
						<Button
							type='submit'
							className={authSubmitButtonClassName}
							disabled={isPending}
						>
							{isPending ? (
								<div className='h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground' />
							) : (
								<span>{t("sendRequest")}</span>
							)}
						</Button>
					</div>
				</form>
			)}
		</AuthCard>
	);
}
