"use client";

import { useTranslations } from "next-intl";
import { Archive, ArchiveRestore, ExternalLink, Loader2, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import {
	useRestoreTemplate,
	useUpdateTemplate,
	type PageTemplate,
	type TemplateVisibility,
} from "@/entities/template";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { ArchiveTemplateDialog } from "./manage/archive-template-dialog";
import { VISIBILITY_ICON } from "./template-meta";

/** Quick visibility / archive changes without opening the template. */
export function TemplateRowActions({ template }: { template: PageTemplate }) {
	const t = useTranslations("creator.templates");
	const tVisibility = useTranslations("creator.visibility");
	const update = useUpdateTemplate();
	const restore = useRestoreTemplate();
	const [archiveOpen, setArchiveOpen] = useState(false);
	const isArchived = template.status === "ARCHIVED";
	const isBusy = update.isPending || restore.isPending;

	const changeVisibility = async (value: string) => {
		const visibility = value as TemplateVisibility;
		if (visibility === template.visibility) return;
		try {
			await update.mutateAsync({
				templateId: template.id,
				payload: { visibility },
			});
			toast.success(
				t("visibilityChanged", {
					name: template.name,
					visibility: tVisibility(visibility),
				}),
			);
		} catch (error) {
			toast.error(getApiErrorMessage(error, t("visibilityFailed")));
		}
	};

	const restoreTemplate = async () => {
		try {
			await restore.mutateAsync(template.id);
			toast.success(t("restored"));
		} catch (error) {
			toast.error(getApiErrorMessage(error, t("restoreFailed")));
		}
	};

	return (
		<>
			{/* Non-modal so the archive dialog opened from it keeps pointer events. */}
			<DropdownMenu modal={false}>
				<DropdownMenuTrigger asChild>
					<Button
						variant='ghost'
						size='icon'
						className='size-8'
						disabled={isBusy}
						aria-label={t("actionsFor", { name: template.name })}
					>
						{isBusy ? (
							<Loader2 className='size-4 animate-spin' />
						) : (
							<MoreHorizontal className='size-4' />
						)}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end' className='w-48'>
					<DropdownMenuItem asChild>
						<Link href={`/creator/templates/${template.id}`}>
							<ExternalLink />
							{t("open")}
						</Link>
					</DropdownMenuItem>

					{!isArchived && (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuLabel className='text-xs text-muted-foreground'>
								{t("visibility")}
							</DropdownMenuLabel>
							<DropdownMenuRadioGroup
								value={template.visibility}
								onValueChange={changeVisibility}
							>
								{(Object.keys(VISIBILITY_ICON) as TemplateVisibility[]).map(
									(value) => {
										const Icon = VISIBILITY_ICON[value];
										return (
											<DropdownMenuRadioItem key={value} value={value}>
												<Icon />
												{tVisibility(value)}
											</DropdownMenuRadioItem>
										);
									},
								)}
							</DropdownMenuRadioGroup>
						</>
					)}

					<DropdownMenuSeparator />
					{isArchived ? (
						<DropdownMenuItem onSelect={restoreTemplate}>
							<ArchiveRestore />
							{t("restore")}
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem
							variant='destructive'
							onSelect={() => setArchiveOpen(true)}
						>
							<Archive />
							{t("archive")}
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>

			<ArchiveTemplateDialog
				template={template}
				open={archiveOpen}
				onOpenChange={setArchiveOpen}
			/>
		</>
	);
}
