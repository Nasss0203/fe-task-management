"use client";

import { Archive, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	useArchiveTeamspace,
	useUpdateTeamspace,
} from "@/entities/teamspace/model/teamspace.mutations";
import type { Teamspace } from "@/entities/teamspace/model/teamspace.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import { ConfirmActionDialog } from "./confirm-action-dialog";

const DEFAULT_ICON = "🏠";
const DESCRIPTION_MAX_LENGTH = 1000;
const ICON_CHOICES = [
	"🏠", "🚀", "💼", "📁", "📚", "🧠", "💡", "🎯",
	"🛠️", "⚙️", "📈", "📊", "🧪", "🎨", "🎧", "📣",
	"🤝", "👥", "🌍", "🏆", "🔒", "⭐", "🔥", "🌱",
];

interface TeamspaceGeneralTabProps {
	teamspace: Teamspace;
	canManage: boolean;
	onArchived: () => void;
}

export function TeamspaceGeneralTab({
	teamspace,
	canManage,
	onArchived,
}: TeamspaceGeneralTabProps) {
	const t = useTranslations("teamspace.general");
	const updateMutation = useUpdateTeamspace(teamspace.id);
	const archiveMutation = useArchiveTeamspace();
	const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

	const handleArchive = () => {
		archiveMutation.mutate(teamspace.id, {
			onSuccess: () => {
				toast.success(t("archived", { name: teamspace.name }));
				setConfirmArchiveOpen(false);
				onArchived();
			},
			onError: (error) =>
				toast.error(
					getApiErrorMessage(error, t("archiveFailed")),
				),
		});
	};

	const [name, setName] = useState(teamspace.name);
	const [icon, setIcon] = useState(teamspace.icon ?? "");
	const [description, setDescription] = useState(teamspace.description ?? "");
	const [iconPickerOpen, setIconPickerOpen] = useState(false);

	const trimmedName = name.trim();
	const trimmedIcon = icon.trim();
	const trimmedDescription = description.trim();

	const isDirty =
		trimmedName !== teamspace.name ||
		trimmedIcon !== (teamspace.icon ?? "") ||
		trimmedDescription !== (teamspace.description ?? "");

	const nameInvalid = trimmedName.length === 0;

	const canSave =
		canManage && isDirty && !nameInvalid && !updateMutation.isPending;

	const handleDiscard = () => {
		setName(teamspace.name);
		setIcon(teamspace.icon ?? "");
		setDescription(teamspace.description ?? "");
	};

	const handlePickIcon = (value: string) => {
		setIcon(value);
		setIconPickerOpen(false);
	};

	const handleSave = () => {
		if (!canSave) return;

		updateMutation.mutate(
			{
				name: trimmedName,
				icon: trimmedIcon || null,
				description: trimmedDescription || null,
			},
			{
				onSuccess: () => toast.success(t("updated")),
				onError: (error) =>
					toast.error(
						getApiErrorMessage(error, t("updateFailed")),
					),
			},
		);
	};

	return (
		<div className='flex flex-col gap-4'>
			<form
				className='flex flex-col gap-4'
				onSubmit={(event) => {
					event.preventDefault();
					handleSave();
				}}
			>
				<section className='flex flex-col gap-4'>
					<Popover open={iconPickerOpen} onOpenChange={setIconPickerOpen}>
						<PopoverTrigger asChild disabled={!canManage}>
							<button
								type='button'
								aria-label={t("changeIcon")}
								className={cn(
									"flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-input text-xl transition-colors",
									"enabled:hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
									"disabled:cursor-default",
								)}
							>
								<span aria-hidden='true'>
									{trimmedIcon || DEFAULT_ICON}
								</span>
							</button>
						</PopoverTrigger>

						<PopoverContent align='start' className='w-72 p-3'>
							<div className='mb-2 flex items-center justify-between'>
								<span className='text-xs font-medium text-muted-foreground'>
									{t("pickIcon")}
								</span>
								{trimmedIcon && (
									<Button
										type='button'
										variant='ghost'
										size='xs'
										onClick={() => handlePickIcon("")}
									>
										{t("removeIcon")}
									</Button>
								)}
							</div>

							<div className='grid grid-cols-8 gap-1'>
								{ICON_CHOICES.map((choice) => (
									<button
										key={choice}
										type='button'
										onClick={() => handlePickIcon(choice)}
										className={cn(
											"flex size-8 items-center justify-center rounded-md text-lg transition-colors hover:bg-muted",
											trimmedIcon === choice &&
												"bg-muted ring-1 ring-foreground/20",
										)}
									>
										{choice}
									</button>
								))}
							</div>

							<Input
								value={icon}
								onChange={(event) => setIcon(event.target.value)}
								maxLength={8}
								placeholder={t("typeEmoji")}
								className='mt-3 h-8'
							/>
						</PopoverContent>
					</Popover>

					<div className='flex min-w-0 flex-col gap-1.5'>
						<Label
							htmlFor='teamspace-name'
							className='text-[13px] font-medium leading-5'
						>
							{t("name")}
						</Label>
						<Input
							id='teamspace-name'
							value={name}
							onChange={(event) => setName(event.target.value)}
							maxLength={150}
							disabled={!canManage}
							aria-invalid={nameInvalid}
							className='h-9 px-2.5 md:text-[13.5px]'
						/>
						{nameInvalid && (
							<p className='text-xs text-destructive'>
								{t("nameEmpty")}
							</p>
						)}
					</div>
				</section>

				<section className='flex flex-col gap-1.5'>
					<div className='flex items-baseline justify-between'>
						<Label
							htmlFor='teamspace-description'
							className='text-[13px] font-medium leading-5'
						>
							{t("description")}
						</Label>
						<span className='text-[11px] tabular-nums text-muted-foreground'>
							{description.length}/{DESCRIPTION_MAX_LENGTH}
						</span>
					</div>
					<textarea
						id='teamspace-description'
						value={description}
						onChange={(event) => setDescription(event.target.value)}
						maxLength={DESCRIPTION_MAX_LENGTH}
						rows={2}
						disabled={!canManage}
						placeholder={t("descriptionPlaceholder")}
						className={cn(
							"w-full resize-none rounded-md border border-input bg-transparent px-2.5 py-2.5 text-[13.5px] leading-5 outline-none transition-[color,box-shadow] placeholder:text-faint dark:bg-input/30",
							"focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
							"disabled:cursor-not-allowed disabled:opacity-50",
						)}
					/>
				</section>

				{canManage ? (
					<div
						className={cn(
							"flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 transition-opacity",
							!isDirty && "pointer-events-none opacity-0",
						)}
						aria-hidden={!isDirty}
					>
						<span className='text-[13px] text-muted-foreground'>
							{t("unsaved")}
						</span>
						<div className='flex gap-2'>
							<Button
								type='button'
								variant='ghost'
								className='text-foreground'
								onClick={handleDiscard}
								disabled={updateMutation.isPending}
							>
								{t("discard")}
							</Button>
							<Button type='submit' disabled={!canSave}>
								{updateMutation.isPending ? t("saving") : t("save")}
							</Button>
						</div>
					</div>
				) : (
					<div className='flex items-center gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground'>
						<Lock className='size-3.5 shrink-0' />
						{t("ownersOnly")}
					</div>
				)}
			</form>

			{canManage && (
				<section className='flex items-center justify-between gap-3 rounded-lg border p-3.5'>
					<div className='min-w-0'>
						<p className='text-[13.5px] font-medium leading-5'>{t("archiveTitle")}</p>
						<p className='mt-0.5 text-xs leading-[18px] text-muted-foreground'>
							{t("archiveDescription")}
						</p>
					</div>
					<Button
						type='button'
						variant='outline'
						className='shrink-0'
						onClick={() => setConfirmArchiveOpen(true)}
					>
						<Archive className='size-3.5' />
						{t("archive")}
					</Button>
				</section>
			)}

			<ConfirmActionDialog
				open={confirmArchiveOpen}
				title={t("archiveConfirmTitle")}
				description={t("archiveConfirmDescription", { name: teamspace.name })}
				confirmLabel={t("archive")}
				pendingLabel={t("archiving")}
				isPending={archiveMutation.isPending}
				onOpenChange={setConfirmArchiveOpen}
				onConfirm={handleArchive}
			/>
		</div>
	);
}
