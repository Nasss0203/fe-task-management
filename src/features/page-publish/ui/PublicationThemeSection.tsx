"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useUploadAttachment } from "@/entities/attachment/model/page.mutations";
import type {
	PagePublication,
	PublicationSettingsPayload,
} from "@/entities/page-publication/model/page-publication.types";
import { useUpdatePublicationSettings } from "@/entities/page-publication/model/page-publication.mutations";
import { getFriendlyApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export const SITE_THEME_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const SITE_THEME_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

type ThemeImageField = "logo" | "favicon";

type PublicationThemeSectionProps = {
	pageId: string;
	workspaceId?: string;
	publication: PagePublication | null;
};

type ThemeImageRowProps = {
	label: string;
	url: string | null;
	hasImage: boolean;
	busy: boolean;
	disabled: boolean;
	onPick: (file: File) => void;
	onRemove: () => void;
};

function ThemeImageRow({ label, url, hasImage, busy, disabled, onPick, onRemove }: ThemeImageRowProps) {
	const t = useTranslations("publishTheme");
	const inputRef = useRef<HTMLInputElement>(null);

	return (
		<div className='flex items-center justify-between gap-4'>
			<div className='flex min-w-0 items-center gap-3'>
				<div className='flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted'>
					{url ? <img src={url} alt={t("preview", { label })} className='size-full object-contain' /> : null}
				</div>
				<p className='text-sm font-medium'>{label}</p>
			</div>
			<div className='flex items-center gap-2'>
				<input
					ref={inputRef}
					type='file'
					accept={SITE_THEME_IMAGE_TYPES.join(",")}
					className='hidden'
					aria-label={t("uploadLabel", { label: label.toLowerCase() })}
					onChange={(event) => {
						const file = event.target.files?.[0];
						event.target.value = "";
						if (file) onPick(file);
					}}
				/>
				<Button
					type='button'
					size='sm'
					variant='outline'
					disabled={disabled || busy}
					onClick={() => inputRef.current?.click()}
				>
					{busy ? t("uploading") : hasImage ? t("replace") : t("upload")}
				</Button>
				{hasImage ? (
					<Button
						type='button'
						size='sm'
						variant='ghost'
						disabled={disabled || busy}
						aria-label={t("removeLabel", { label: label.toLowerCase() })}
						onClick={onRemove}
					>
						{t("remove")}
					</Button>
				) : null}
			</div>
		</div>
	);
}

export function PublicationThemeSection({ pageId, workspaceId, publication }: PublicationThemeSectionProps) {
	const t = useTranslations("publishTheme");
	const uploadAttachment = useUploadAttachment();
	const updateTheme = useUpdatePublicationSettings(pageId);
	const [uploading, setUploading] = useState<ThemeImageField | null>(null);

	const theme = publication?.theme;
	const savedAccent = theme?.accent_color ?? "";
	const [accent, setAccent] = useState(savedAccent);
	const accentValid = HEX_COLOR.test(accent);
	const disabled = !publication || !workspaceId;

	const save = async (payload: PublicationSettingsPayload, fallback: string) => {
		if (!publication) return false;

		try {
			await updateTheme.mutateAsync({ siteId: publication.site_id, payload });
			return true;
		} catch (error) {
			toast.error(getFriendlyApiErrorMessage(error, fallback));
			return false;
		}
	};

	const handlePick = async (field: ThemeImageField, file: File) => {
		if (!workspaceId) return;
		if (!SITE_THEME_IMAGE_TYPES.includes(file.type) || file.size > SITE_THEME_IMAGE_MAX_BYTES) {
			toast.error(t("imageRules"));
			return;
		}

		setUploading(field);
		try {
			const attachment = await uploadAttachment.mutateAsync({ workspaceId, file });
			await save(
				field === "logo"
					? { logo_attachment_id: attachment.id }
					: { favicon_attachment_id: attachment.id },
				t("themeFailed"),
			);
		} catch (error) {
			toast.error(getFriendlyApiErrorMessage(error, t("uploadFailed")));
		} finally {
			setUploading(null);
		}
	};

	const handleAccentSave = async (value: string | null) => {
		const saved = await save({ accent_color: value }, t("accentFailed"));
		if (saved && value === null) setAccent("");
	};

	return (
		<section className='space-y-3' aria-labelledby='publication-theme-heading'>
			<h3 id='publication-theme-heading' className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>
				{t("theme")}
			</h3>
			<ThemeImageRow
				label={t("logo")}
				url={theme?.logo_url ?? null}
				hasImage={Boolean(theme?.logo_attachment_id)}
				busy={uploading === "logo"}
				disabled={disabled || updateTheme.isPending}
				onPick={(file) => void handlePick("logo", file)}
				onRemove={() => void save({ logo_attachment_id: null }, t("removeLogoFailed"))}
			/>
			<ThemeImageRow
				label={t("favicon")}
				url={theme?.favicon_url ?? null}
				hasImage={Boolean(theme?.favicon_attachment_id)}
				busy={uploading === "favicon"}
				disabled={disabled || updateTheme.isPending}
				onPick={(file) => void handlePick("favicon", file)}
				onRemove={() => void save({ favicon_attachment_id: null }, t("removeFaviconFailed"))}
			/>
			<div className='space-y-1.5'>
				<label htmlFor='publication-accent-color' className='text-sm font-medium'>
					{t("accent")}
				</label>
				<div className='flex items-center gap-2'>
					<input
						type='color'
						aria-label={t("pickAccent")}
						className='h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1 disabled:cursor-not-allowed'
						value={accentValid ? accent.toLowerCase() : "#000000"}
						disabled={!publication}
						onChange={(event) => setAccent(event.target.value)}
					/>
					<Input
						id='publication-accent-color'
						value={accent}
						maxLength={7}
						placeholder='#2563eb'
						disabled={!publication}
						aria-invalid={accent !== "" && !accentValid}
						onChange={(event) => setAccent(event.target.value.trim())}
					/>
					<Button
						type='button'
						size='sm'
						disabled={!publication || !accentValid || accent.toLowerCase() === savedAccent || updateTheme.isPending}
						onClick={() => void handleAccentSave(accent.toLowerCase())}
					>
						{t("apply")}
					</Button>
					{savedAccent ? (
						<Button
							type='button'
							size='sm'
							variant='ghost'
							disabled={updateTheme.isPending}
							onClick={() => void handleAccentSave(null)}
						>
							{t("reset")}
						</Button>
					) : null}
				</div>
				{accent !== "" && !accentValid ? (
					<p className='text-xs text-destructive'>{t("hexRule")}</p>
				) : null}
			</div>
		</section>
	);
}
