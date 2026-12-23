"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, Check, ImageIcon, ImageUp, Trash2 } from "lucide-react";
import Link from "next/link";
import {
	useRef,
	useState,
	type FormEvent,
	type ReactNode,
} from "react";

import {
	CREATOR_LINK_KEYS,
	CreatorAvatar,
	type CreatorImageKind,
	CreatorLinkIcon,
	type CreatorLinkKey,
	type MyCreatorProfile,
	type UpsertCreatorProfileInput,
	useMyCreatorProfile,
	useSetCreatorImage,
	useUpsertMyCreatorProfile,
} from "@/entities/creator";
import { useUser } from "@/features/auth";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";

const HANDLE_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const MAX_BIO_LENGTH = 1000;
const FORM_ID = "creator-profile-form";

const LINK_FIELDS: Record<CreatorLinkKey, { label: string; placeholder: string }> = {
	website: { label: "Website", placeholder: "https://your-site.com" },
	x: { label: "X", placeholder: "https://x.com/you" },
	github: { label: "GitHub", placeholder: "https://github.com/you" },
	linkedin: { label: "LinkedIn", placeholder: "https://linkedin.com/in/you" },
	youtube: { label: "YouTube", placeholder: "https://youtube.com/@you" },
	facebook: { label: "Facebook", placeholder: "https://facebook.com/you" },
};

const IMAGE_MAX_MB: Record<CreatorImageKind, number> = {
	avatar: 2,
	cover: 5,
};

export function CreatorProfilePage() {
	const t = useTranslations("creator.profile");
	const { user } = useUser();
	const query = useMyCreatorProfile(user?.id);
	const save = useUpsertMyCreatorProfile(user?.id);
	const createButtonRef = useRef<HTMLButtonElement>(null);
	const [pointsToCreate, setPointsToCreate] = useState(false);
	const [submittedFromHeader, setSubmittedFromHeader] = useState(false);
	const needsProfile = query.isSuccess && !query.data.has_profile;

	function pointToCreate() {
		setPointsToCreate(true);
		createButtonRef.current?.focus();
	}

	function handleSubmit(input: UpsertCreatorProfileInput) {
		setSubmittedFromHeader(needsProfile);
		save.mutate(input);
	}

	return (
		<div className='flex flex-col gap-6'>
			<header className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
				<div className='flex min-w-0 flex-col gap-1'>
					<h1 className='text-2xl font-semibold tracking-tight'>{t("title")}</h1>
					<p className='text-[13.5px] text-muted-foreground'>
						{t("description")}
					</p>
				</div>
				<div className='flex shrink-0 flex-col items-start gap-1.5 sm:max-w-[50%] sm:items-end'>
					{query.data?.has_profile && (
						<Button asChild variant='outline' size='sm'>
							<Link href={`/creators/${query.data.handle}`} target='_blank'>
								<ArrowRight className='size-3.5' />
								{t("viewPublic")}
							</Link>
						</Button>
					)}
					{needsProfile && (
						<Button
							ref={createButtonRef}
							type='submit'
							form={FORM_ID}
							size='sm'
							disabled={save.isPending}
							className={cn(
								pointsToCreate &&
									"ring-[3px] ring-ring/60 motion-safe:animate-[pulse_0.6s_ease-in-out_3]",
							)}
						>
							{save.isPending ? t("saving") : t("create")}
						</Button>
					)}
					{submittedFromHeader && <SaveStatus save={save} />}
					{needsProfile && pointsToCreate && (
						<p role='status' className='text-[12.5px] text-muted-foreground'>
							{t("saveFirst")}
						</p>
					)}
				</div>
			</header>

			{query.isPending ? (
				<div className='flex flex-col gap-3'>
					<Skeleton className='h-40 w-full rounded-xl' />
					<Skeleton className='h-10 w-1/2 rounded-lg' />
				</div>
			) : query.isError || !query.data ? (
				<div
					role='alert'
					className='flex items-center justify-between gap-3 rounded-xl border bg-card p-5 text-sm text-muted-foreground'
				>
					{t("loadFailed")}
					<Button variant='outline' size='sm' onClick={() => query.refetch()}>
						{t("tryAgain")}
					</Button>
				</div>
			) : (
				<>
					<ImagesSection
						profile={query.data}
						userId={user?.id}
						accountAvatarUrl={user?.avatarUrl ?? null}
						onProfileNeeded={pointToCreate}
					/>
					<ProfileForm
						key={`${query.data.has_profile}-${query.data.handle}`}
						profile={query.data}
						isSaving={save.isPending}
						onSubmit={handleSubmit}
						status={!submittedFromHeader && <SaveStatus save={save} />}
					/>
				</>
			)}
		</div>
	);
}

function SaveStatus({
	save,
}: {
	save: ReturnType<typeof useUpsertMyCreatorProfile>;
}) {
	const t = useTranslations("creator.profile");

	if (save.isError) {
		return (
			<p role='alert' className='text-sm text-destructive'>
				{getApiErrorMessage(save.error, t("saveFailed"))}
			</p>
		);
	}

	if (!save.isSuccess) return null;

	return (
		<span
			role='status'
			className='inline-flex items-center gap-1 text-[12.5px] text-emerald-600 dark:text-emerald-400'
		>
			<Check className='size-3.5' />
			{t("saved")}
		</span>
	);
}

function ImagesSection({
	profile,
	userId,
	accountAvatarUrl,
	onProfileNeeded,
}: {
	profile: MyCreatorProfile;
	userId: string | undefined;
	accountAvatarUrl: string | null;
	onProfileNeeded: () => void;
}) {
	const t = useTranslations("creator.profile");
	const hasOwnAvatar =
		Boolean(profile.avatar_url) && profile.avatar_url !== accountAvatarUrl;

	return (
		<section
			aria-labelledby='creator-images-title'
			className='flex flex-col gap-4 rounded-[12px] border bg-card p-5'
		>
			<div className='flex flex-col gap-0.5'>
				<h2 id='creator-images-title' className='text-[15px] font-semibold'>
					{t("imagesTitle")}
				</h2>
				<p className='text-[13px] text-muted-foreground'>
					{t("imagesHint")}
				</p>
			</div>

			<div className='grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]'>
				<ImageCard
					kind='avatar'
					title={t("avatar")}
					hint={t("avatarHint")}
					userId={userId}
					canUpload={profile.has_profile}
					canRemove={hasOwnAvatar}
					onProfileNeeded={onProfileNeeded}
					tileClassName='bg-background/60'
				>
					<CreatorAvatar
						src={profile.avatar_url}
						name={profile.display_name || profile.handle}
						className='size-20 shrink-0 rounded-full text-[24px] shadow-xs ring-2 ring-background sm:size-[84px]'
					/>
				</ImageCard>

				<ImageCard
					kind='cover'
					title={t("cover")}
					hint={t("coverHint")}
					userId={userId}
					canUpload={profile.has_profile}
					canRemove={Boolean(profile.cover_url)}
					onProfileNeeded={onProfileNeeded}
					tileClassName='bg-gradient-to-r from-[#c9d6f2]/50 to-[#eadff2]/50 text-muted-foreground dark:from-slate-800/80 dark:to-indigo-950/60'
				>
					{profile.cover_url ? (
						/* eslint-disable-next-line @next/next/no-img-element */
						<img
							src={profile.cover_url}
							alt=''
							className='h-full w-full object-cover'
						/>
					) : (
						<div className='flex flex-col items-center gap-1.5 text-muted-foreground/70'>
							<ImageIcon className='size-6' />
							<span className='text-xs'>{t("noCover")}</span>
						</div>
					)}
				</ImageCard>
			</div>

			{!profile.has_profile && (
				<p className='text-[13px] text-muted-foreground'>
					{t("saveFirst")}
				</p>
			)}
		</section>
	);
}

function ImageCard({
	kind,
	title,
	hint,
	userId,
	canUpload,
	canRemove,
	onProfileNeeded,
	tileClassName,
	children,
}: {
	kind: CreatorImageKind;
	title: string;
	hint: string;
	userId: string | undefined;
	canUpload: boolean;
	canRemove: boolean;
	onProfileNeeded: () => void;
	tileClassName: string;
	children: ReactNode;
}) {
	const t = useTranslations("creator.profile");
	const inputRef = useRef<HTMLInputElement>(null);
	const mutation = useSetCreatorImage(userId);
	const [error, setError] = useState<string | null>(null);
	const maxMb = IMAGE_MAX_MB[kind];
	const uploadLabel = t(`images.${kind}.upload`);
	const removeLabel = t(`images.${kind}.remove`);

	function setImage(file: File | null) {
		setError(null);
		mutation.mutate(
			{ kind, file },
			{ onError: (mutationError) => setError(getApiErrorMessage(mutationError, t("uploadFailed"))) },
		);
	}

	function upload(file: File | undefined) {
		if (!file) return;
		if (file.size > maxMb * 1024 * 1024) {
			setError(t(`images.${kind}.tooLarge`, { size: maxMb }));
			return;
		}
		setImage(file);
	}

	function openFilePicker() {
		inputRef.current?.click();
	}

	return (
		<div className='flex flex-col justify-between gap-3 rounded-[10px] border border-border/70 bg-muted/20 p-3.5'>
			<div
				className={cn(
					"group/tile relative flex h-28 w-full items-center justify-center overflow-hidden rounded-[8px] border border-border/50 sm:h-32",
					tileClassName,
				)}
			>
				{children}
				<button
					type='button'
					aria-label={canUpload ? uploadLabel : t("saveFirst")}
					disabled={mutation.isPending}
					onClick={canUpload ? openFilePicker : onProfileNeeded}
					className='absolute inset-0 cursor-pointer rounded-[8px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset disabled:cursor-default'
				/>
				{canUpload && (
					<div
						className={cn(
							"pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover/tile:opacity-100 group-has-[:focus-visible]/tile:opacity-100 [@media(hover:none)]:hidden",
							mutation.isPending && "opacity-100 [@media(hover:none)]:flex",
						)}
					>
						<span
							aria-hidden
							className='inline-flex items-center gap-1.5 text-[13px] font-medium text-white'
						>
							<ImageUp className='size-4' />
							{mutation.isPending ? t("uploading") : uploadLabel}
						</span>
						{canRemove && !mutation.isPending && (
							<button
								type='button'
								aria-label={removeLabel}
								title={removeLabel}
								onClick={() => setImage(null)}
								className='pointer-events-auto absolute top-2 right-2 flex size-7 items-center justify-center rounded-md bg-black/50 text-white outline-none hover:bg-destructive focus-visible:ring-[3px] focus-visible:ring-white/70'
							>
								<Trash2 className='size-4' />
							</button>
						)}
					</div>
				)}
			</div>

			<div className='flex flex-wrap items-center justify-between gap-2'>
				<div className='flex flex-col'>
					<span className='text-[13px] font-medium text-foreground'>{title}</span>
					<span className='text-[11.5px] text-muted-foreground'>{hint}</span>
				</div>
				{canUpload && (
					<div className='flex items-center gap-2'>
						<input
							ref={inputRef}
							type='file'
							accept='image/png,image/jpeg,image/webp'
							className='hidden'
							onChange={(event) => {
								upload(event.target.files?.[0]);
								event.target.value = "";
							}}
						/>
						<Button
							type='button'
							variant='outline'
							size='sm'
							disabled={mutation.isPending}
							onClick={openFilePicker}
						>
							<ImageUp className='mr-1.5 size-4' />
							{mutation.isPending ? t("uploading") : uploadLabel}
						</Button>
						{canRemove && (
							<Button
								type='button'
								variant='ghost'
								size='sm'
								aria-label={removeLabel}
								disabled={mutation.isPending}
								onClick={() => setImage(null)}
							>
								<Trash2 className='size-4' />
							</Button>
						)}
					</div>
				)}
			</div>
			{error && (
				<p role='alert' className='text-xs text-destructive'>
					{error}
				</p>
			)}
		</div>
	);
}

function ProfileForm({
	profile,
	isSaving,
	onSubmit,
	status,
}: {
	profile: MyCreatorProfile;
	isSaving: boolean;
	onSubmit: (input: UpsertCreatorProfileInput) => void;
	status: ReactNode;
}) {
	const t = useTranslations("creator.profile");
	const handleInputRef = useRef<HTMLInputElement>(null);
	const [handle, setHandle] = useState(profile.handle);
	const [displayName, setDisplayName] = useState(profile.display_name ?? "");
	const [headline, setHeadline] = useState(profile.headline ?? "");
	const [bio, setBio] = useState(profile.bio ?? "");
	const [links, setLinks] = useState<Record<CreatorLinkKey, string>>(
		() =>
			Object.fromEntries(
				CREATOR_LINK_KEYS.map((key) => [key, profile.links[key] ?? ""]),
			) as Record<CreatorLinkKey, string>,
	);

	const normalizedHandle = handle.trim().toLowerCase();
	const handleIsValid = HANDLE_PATTERN.test(normalizedHandle);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!handleIsValid) {
			handleInputRef.current?.focus();
			return;
		}

		onSubmit({
			handle: normalizedHandle,
			display_name: displayName.trim() || null,
			headline: headline.trim() || null,
			bio: bio.trim() || null,
			...(Object.fromEntries(
				CREATOR_LINK_KEYS.map((key) => [key, links[key].trim() || null]),
			) as Record<CreatorLinkKey, string | null>),
		});
	}

	return (
		<form id={FORM_ID} onSubmit={handleSubmit} className='flex flex-col gap-4 rounded-[12px] border bg-card p-5'>
			<div className='flex flex-col gap-4'>
				<div className='flex flex-col gap-1.5'>
					<Label htmlFor='creator-handle' className='text-[13px] font-medium'>
						{t("handle")}
					</Label>
					<div className='flex h-9 items-center overflow-hidden rounded-[8px] border focus-within:ring-2 focus-within:ring-ring/50'>
						<span className='flex h-full shrink-0 items-center border-r bg-muted/60 px-2.5 text-[13px] text-muted-foreground'>
							/creators/
						</span>
						<input
							ref={handleInputRef}
							id='creator-handle'
							value={handle}
							onChange={(event) => setHandle(event.target.value)}
							maxLength={30}
							aria-invalid={!handleIsValid}
							aria-describedby='creator-handle-help'
							className='min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-[13.5px] outline-none'
						/>
					</div>
					<p
						id='creator-handle-help'
						className={cn("text-[12px]", handleIsValid ? "text-muted-foreground" : "text-destructive")}
					>
						{t("handleHint")}
					</p>
				</div>

				<div className='flex flex-col gap-1.5'>
					<Label htmlFor='creator-display-name' className='text-[13px] font-medium'>
						{t("displayName")}
					</Label>
					<Input
						id='creator-display-name'
						value={displayName}
						onChange={(event) => setDisplayName(event.target.value)}
						maxLength={60}
						placeholder={t("displayNameHint")}
						className='rounded-[8px] text-[13.5px]'
					/>
				</div>

				<div className='flex flex-col gap-1.5'>
					<Label htmlFor='creator-headline' className='text-[13px] font-medium'>
						{t("headline")}
					</Label>
					<Input
						id='creator-headline'
						value={headline}
						onChange={(event) => setHeadline(event.target.value)}
						maxLength={120}
						placeholder={t("headlineHint")}
						className='rounded-[8px] text-[13.5px]'
					/>
				</div>

				<div className='flex flex-col gap-1.5'>
					<Label htmlFor='creator-bio' className='text-[13px] font-medium'>
						{t("bio")}
					</Label>
					<textarea
						id='creator-bio'
						value={bio}
						onChange={(event) => setBio(event.target.value)}
						maxLength={MAX_BIO_LENGTH}
						rows={4}
						className='w-full resize-y rounded-[8px] border bg-transparent px-3 py-2 text-[13.5px] shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50'
						placeholder={t("bioHint")}
					/>
					<p className='text-right text-[11px] tabular-nums text-muted-foreground'>
						{bio.length}/{MAX_BIO_LENGTH}
					</p>
				</div>
			</div>

			<fieldset className='flex flex-col gap-2 pt-1'>
				<legend className='mb-1.5 text-[13px] font-medium'>{t("links")}</legend>
				<div className='flex flex-col gap-2'>
					{CREATOR_LINK_KEYS.map((key) => (
						<div
							key={key}
							className='flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5'
						>
							<Label
								htmlFor={`creator-link-${key}`}
								className='w-[90px] shrink-0 text-[13px] font-normal text-muted-foreground'
							>
								<CreatorLinkIcon linkKey={key} />
								{LINK_FIELDS[key].label}
							</Label>
							<Input
								id={`creator-link-${key}`}
								type='url'
								inputMode='url'
								value={links[key]}
								onChange={(event) =>
									setLinks((current) => ({ ...current, [key]: event.target.value }))
								}
								maxLength={255}
								placeholder={LINK_FIELDS[key].placeholder}
								className='flex-1 rounded-[8px] text-[13.5px]'
							/>
						</div>
					))}
				</div>
			</fieldset>

			{profile.has_profile && (
				<div className='flex items-center justify-end gap-2.5 pt-1'>
					{status}
					<Button type='submit' size='sm' disabled={!handleIsValid || isSaving}>
						{isSaving ? t("saving") : t("save")}
					</Button>
				</div>
			)}
		</form>
	);
}
