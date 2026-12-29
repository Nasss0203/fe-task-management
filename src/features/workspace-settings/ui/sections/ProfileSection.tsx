import { useLocale, useTranslations } from "next-intl";
import { Camera, KeyRound, LogOut, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";

import {
	useAccount,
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

import { useSettingsDialog } from "../../model/use-settings-dialog";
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
	const hasPassword = account?.hasPassword ?? true;
	const setSettingsOpen = useSettingsDialog((state) => state.setOpen);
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
				<SettingsRow
					label={t("password")}
					description={
						hasPassword
							? t("passwordDescription")
							: t("googlePasswordDescription")
					}
				>
					<Button variant='outline' asChild>
						<Link
							href='/settings/security'
							onClick={() => setSettingsOpen(false)}
						>
							<KeyRound className='size-3.5' />
							{hasPassword ? t("changePassword") : t("setPassword")}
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

export default ProfileSection;
