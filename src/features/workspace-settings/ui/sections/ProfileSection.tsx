import { useLocale, useTranslations } from "next-intl";
import { Camera, KeyRound, LogOut, Mail, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
	useAccount,
	useChangePassword,
	useRemoveAvatar,
	useUpdateUsername,
	useUploadAvatar,
} from "@/entities/user/model/account.queries";
import { USERNAME_LETTER_PATTERN } from "@/entities/user/model/username";
import { useLogout, useUser } from "@/features/auth";
import { getApiErrorMessage, getTranslatedApiErrorMessage } from "@/shared/lib/api-error-message";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";

import { getInitials } from "./people/people.utils";
import {
	SettingsGroup,
	SettingsHeader,
	SettingsRow,
	formatSettingsDate,
} from "./settings-layout";

const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];

const ProfileSection = () => {
	const t = useTranslations("settings.profile");
	const locale = useLocale();
	const errors = useTranslations("errors");
	const { user } = useUser();
	const logout = useLogout();
	const { data: account } = useAccount();
	const updateUsername = useUpdateUsername();
	const uploadAvatar = useUploadAvatar();
	const removeAvatar = useRemoveAvatar();

	const fileInputRef = useRef<HTMLInputElement>(null);
	const [username, setUsername] = useState("");
	const [syncedUsername, setSyncedUsername] = useState<string>();

	if (user && user.username !== syncedUsername) {
		setSyncedUsername(user.username);
		setUsername(user.username);
	}

	if (!user) return null;

	const displayName = user.username || user.email;
	const avatarBusy = uploadAvatar.isPending || removeAvatar.isPending;

	const saveUsername = () => {
		const next = username.trim();
		if (!next || next === user.username || updateUsername.isPending) {
			setUsername(user.username);
			return;
		}
		if (!USERNAME_LETTER_PATTERN.test(next)) {
			setUsername(user.username);
			toast.error(t("nameLetter"));
			return;
		}
		updateUsername.mutate(next, {
			onSuccess: () => toast.success(t("nameUpdated")),
			onError: (error) => {
				setUsername(user.username);
				toast.error(getTranslatedApiErrorMessage(error, errors, getApiErrorMessage(error, t("nameFailed"))));
			},
		});
	};

	const handleAvatarFile = (file: File | undefined) => {
		if (!file) return;
		if (!AVATAR_TYPES.includes(file.type)) {
			toast.error(t("imageType"));
			return;
		}
		if (file.size > AVATAR_MAX_BYTES) {
			toast.error(t("imageSize"));
			return;
		}
		uploadAvatar.mutate(file, {
			onSuccess: () => toast.success(t("photoUpdated")),
			onError: (error) =>
				toast.error(getTranslatedApiErrorMessage(error, errors, getApiErrorMessage(error, t("uploadFailed")))),
		});
	};

	return (
		<div>
			<SettingsHeader
				title={t("title")}
				description={t("description")}
			/>

			<div className='mb-6 flex flex-wrap items-center gap-4'>
				<button
					type='button'
					onClick={() => fileInputRef.current?.click()}
					disabled={avatarBusy}
					aria-label={t("changePhoto")}
					className='group relative size-16 shrink-0 overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				>
					<Avatar className='size-16'>
						{user.avatarUrl ? (
							<AvatarImage src={user.avatarUrl} alt={displayName} />
						) : null}
						<AvatarFallback className='bg-brand-indigo text-[22px] font-semibold text-white'>
							{getInitials(displayName)}
						</AvatarFallback>
					</Avatar>
					<span className='absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-disabled:opacity-100'>
						<Camera className='size-5' />
					</span>
				</button>
				<input
					ref={fileInputRef}
					type='file'
					accept={AVATAR_TYPES.join(",")}
					className='hidden'
					onChange={(event) => {
						handleAvatarFile(event.target.files?.[0]);
						event.target.value = "";
					}}
				/>

				<div className='flex gap-2'>
					<Button
						variant='outline'
						disabled={avatarBusy}
						onClick={() => fileInputRef.current?.click()}
						className='gap-1.5'
					>
						<Upload className='size-3.5' />
						{uploadAvatar.isPending ? t("uploading") : t("changePhoto")}
					</Button>
					{user.avatarUrl && (
						<Button
							variant='ghost'
							disabled={avatarBusy}
							className='text-foreground'
							aria-label={t("removePhoto")}
							onClick={() =>
								removeAvatar.mutate(undefined, {
									onError: (error) =>
										toast.error(
											getTranslatedApiErrorMessage(error, errors, getApiErrorMessage(error, t("removeFailed"))),
										),
								})
							}
						>
							{t("remove")}
						</Button>
					)}
				</div>
			</div>

			<SettingsGroup title={t("account")}>
				<SettingsRow
					label={t("name")}
					description={t("nameDescription")}
				>
					<Input
						value={username}
						onChange={(event) => setUsername(event.target.value)}
						onBlur={saveUsername}
						onKeyDown={(event) => {
							if (event.key === "Enter") event.currentTarget.blur();
							if (event.key === "Escape") setUsername(user.username);
						}}
						maxLength={100}
						disabled={updateUsername.isPending}
						aria-label={t("name")}
						aria-invalid={username.trim().length < 2}
						className='h-[34px] w-full sm:w-[260px]'
					/>
				</SettingsRow>
				<SettingsRow
					label={t("email")}
					description={t("emailDescription")}
				>
					<span className='break-all text-[13.5px] leading-5 text-muted-foreground'>{user.email}</span>
				</SettingsRow>
				<SettingsRow label={t("memberSince")}>
					<span className='text-[13.5px] text-muted-foreground'>
						{formatSettingsDate(user.createdAt, locale)}
					</span>
				</SettingsRow>
			</SettingsGroup>

			<SettingsGroup title={t("security")}>
				<ChangePasswordRow hasPassword={account?.hasPassword ?? true} />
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
				<SettingsRow
					label={t("logout")}
					description={t("logoutDescription")}
				>
					<Button
						variant='outline'
						disabled={logout.isPending}
						onClick={() => logout.mutate()}
					>
						<LogOut className='size-3.5' />
						{logout.isPending ? t("loggingOut") : t("logout")}
					</Button>
				</SettingsRow>
			</SettingsGroup>
		</div>
	);
};

function ChangePasswordRow({ hasPassword }: { hasPassword: boolean }) {
	const t = useTranslations("settings.profile");
	const errors = useTranslations("errors");
	const changePassword = useChangePassword();
	const [open, setOpen] = useState(false);
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string>();

	const reset = () => {
		setOpen(false);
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

	if (!open) {
		return (
			<SettingsRow
				label={t("password")}
				description={
					hasPassword
						? t("passwordDescription")
						: t("googlePasswordDescription")
				}
			>
				<Button variant='outline' onClick={() => setOpen(true)}>
					<KeyRound className='size-3.5' />
					{hasPassword ? t("changePassword") : t("setPassword")}
				</Button>
			</SettingsRow>
		);
	}

	return (
		<form onSubmit={submit} className='space-y-3 py-4'>
			<div className='text-[13.5px] font-medium leading-5'>
				{hasPassword ? t("changePassword") : t("setPassword")}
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

export default ProfileSection;
