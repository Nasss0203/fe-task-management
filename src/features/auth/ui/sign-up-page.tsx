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
import { USERNAME_LETTER_PATTERN } from "@/entities/user/model/username";
import { useRegister } from "../model/use-auth";
import { getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

export default function SignUp() {
	const t = useTranslations("auth");
	const errors = useTranslations("errors");
	const formSchema = z.object({
		email: z
			.string()
			.email(t("invalidEmail"))
			.min(5, t("emailMin"))
			.max(255, t("emailMax")),
		username: z
			.string()
			.min(5, t("usernameMin"))
			.max(32, t("usernameMax"))
			.regex(USERNAME_LETTER_PATTERN, t("usernameLetter")),
		password: z
			.string()
			.min(6, t("passwordMin"))
			.max(100, t("passwordMax")),
	});
	const router = useRouter();
	const { mutate, isPending } = useRegister();
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: "",
			username: "",
			password: "",
		},
	});

	function onSubmit(data: z.infer<typeof formSchema>) {
		mutate(data, {
			onSuccess: () => {
				toast.success(t("signUpSuccess"), {
					description:
						t("verifyInstructions"),
				});
				router.push("/verify-email");
			},
			onError: (err: unknown) => {
				toast.error(t("signUpFailed"), {
					description: getTranslatedApiErrorMessage(
						err,
						errors,
						t("signUpFallback"),
					),
				});
			},
		});
	}

	return (
		<AuthCard
			title={t("createAccount")}
			description={t("signUpDescription")}
			alternateText={t("hasAccount")}
			alternateHref='/sign-in'
			alternateLabel={t("signIn")}
			googleLabel={t("google")}
		>
			<form
				id='sign-up-form'
				onSubmit={form.handleSubmit(onSubmit)}
				className='flex flex-col gap-3.5'
			>
				<FieldGroup className='gap-3.5'>
					<Controller
						name='email'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='sign-up-email' className='text-[13px] font-medium text-foreground'>
									{t("email")}
								</FieldLabel>
								<Input
									{...field}
									id='sign-up-email'
									type='email'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("emailExample")}
									autoComplete='email'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>

					<Controller
						name='username'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid} className='gap-1.5'>
								<FieldLabel htmlFor='sign-up-username' className='text-[13px] font-medium text-foreground'>
									{t("username")}
								</FieldLabel>
								<Input
									{...field}
									id='sign-up-username'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("usernameExample")}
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
								<FieldLabel htmlFor='sign-up-password' className='text-[13px] font-medium text-foreground'>
									{t("password")}
								</FieldLabel>
								<PasswordInput
									{...field}
									id='sign-up-password'
									aria-invalid={fieldState.invalid}
									className={authInputClassName}
									placeholder={t("passwordHint")}
									autoComplete='new-password'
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
						form='sign-up-form'
						className={authSubmitButtonClassName}
						disabled={isPending}
					>
						{isPending ? (
							<div className='h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground' />
						) : (
							<span>{t("signUp")}</span>
						)}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}
