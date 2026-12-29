"use client";

import { Mail } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
	useAccount,
	useChangePassword,
} from "@/entities/user/model/account.queries";
import { getApiErrorMessage, getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import { PasswordInput } from "@/shared/ui/password-input";
import { Skeleton } from "@/shared/ui/skeleton";

import { SettingsGroup, SettingsRow } from "./sections/settings-layout";

export function SecurityPage() {
	const t = useTranslations("settings.profile");
	const tCommon = useTranslations("common");
	const { data: account, isPending, refetch } = useAccount();

	return (
		<div className='mx-auto w-full max-w-[860px] px-4 pb-12 sm:px-6'>
			<header className='mb-6'>
				<h1 className='text-2xl font-semibold leading-8'>{t("security")}</h1>
				<p className='mt-1 text-sm leading-5 text-muted-foreground'>
					{t("securityDescription")}
				</p>
			</header>

			{account ? (
				<SettingsGroup>
					<ChangePasswordForm hasPassword={account.hasPassword} />
					<SettingsRow
						label={t("forgot")}
						description={t("forgotDescription")}
					>
						<Button variant='outline' asChild>
							<Link href='/forgot-password'>
								<Mail className='size-3.5' />
								{t("resetEmail")}
							</Link>
						</Button>
					</SettingsRow>
				</SettingsGroup>
			) : isPending ? (
				<div role='status' className='grid max-w-md gap-3 py-4'>
					<Skeleton className='h-5 w-32' />
					<Skeleton className='h-9 w-full' />
					<Skeleton className='h-9 w-full' />
				</div>
			) : (
				<div className='flex flex-col items-start gap-3 py-4'>
					<p role='alert' className='text-sm text-muted-foreground'>
						{t("accountLoadFailed")}
					</p>
					<Button variant='outline' onClick={() => void refetch()}>
						{tCommon("tryAgain")}
					</Button>
				</div>
			)}
		</div>
	);
}

function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
	const t = useTranslations("settings.profile");
	const errors = useTranslations("errors");
	const changePassword = useChangePassword();
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string>();

	const reset = () => {
		setCurrentPassword("");
		setNewPassword("");
		setConfirmPassword("");
		setError(undefined);
	};

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (newPassword.length < 6) {
			setError(t("passwordMin"));
			return;
		}
		if (newPassword !== confirmPassword) {
			setError(t("passwordMismatch"));
			return;
		}
		setError(undefined);
		changePassword.mutate(
			{
				currentPassword: hasPassword ? currentPassword : undefined,
				newPassword,
			},
			{
				onSuccess: () => {
					toast.success(hasPassword ? t("passwordChanged") : t("passwordSet"));
					reset();
				},
				onError: (mutationError) =>
					setError(
						getTranslatedApiErrorMessage(mutationError, errors, getApiErrorMessage(mutationError, t("passwordFailed"))),
					),
			},
		);
	};

	return (
		<form onSubmit={submit} className='space-y-3 py-4'>
			<div>
				<h2 className='text-[13.5px] font-medium leading-5'>
					{hasPassword ? t("changePassword") : t("setPassword")}
				</h2>
				{!hasPassword && (
					<p className='mt-0.5 text-[12.5px] leading-[19px] text-muted-foreground'>
						{t("googlePasswordDescription")}
					</p>
				)}
			</div>
			<div className='grid max-w-md gap-3'>
				{hasPassword && (
					<PasswordInput
						value={currentPassword}
						onChange={(event) => setCurrentPassword(event.target.value)}
						placeholder={t("currentPassword")}
						autoComplete='current-password'
						required
					/>
				)}
				<PasswordInput
					value={newPassword}
					onChange={(event) => setNewPassword(event.target.value)}
					placeholder={t("newPassword")}
					autoComplete='new-password'
					required
				/>
				<PasswordInput
					value={confirmPassword}
					onChange={(event) => setConfirmPassword(event.target.value)}
					placeholder={t("confirmPassword")}
					autoComplete='new-password'
					required
				/>
			</div>
			{error && (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			)}
			<div className='flex gap-2'>
				<Button type='submit' disabled={changePassword.isPending}>
					{changePassword.isPending ? t("saving") : t("savePassword")}
				</Button>
				<Button
					type='button'
					variant='ghost'
					disabled={changePassword.isPending}
					onClick={reset}
				>
					{t("cancel")}
				</Button>
			</div>
		</form>
	);
}
