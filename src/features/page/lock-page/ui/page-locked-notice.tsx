"use client";

import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { toast } from "sonner";

import { useSetPageLock } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";

interface PageLockedNoticeProps {
	page: Page;
}

export function PageLockedNotice({ page }: PageLockedNoticeProps) {
	const t = useTranslations("pageLocked");
	const setPageLock = useSetPageLock();

	if (!page.isLocked) {
		return null;
	}

	return (
		<div
			role='status'
			className='flex items-center gap-2 pl-[52px] text-sm text-muted-foreground'
		>
			<Lock className='size-3.5' />
			<span>{t("title")}</span>

			{page.canLock && (
				<Button
					variant='ghost'
					size='sm'
					className='h-7 px-2'
					disabled={setPageLock.isPending}
					onClick={() => {
						setPageLock.mutate(
							{
								pageId: page.id,
								workspaceId: page.workspace_id,
								locked: false,
							},
							{
								onError: (error) => {
									toast.error(
										getApiErrorMessage(error, t("unlockFailed")),
									);
								},
							},
						);
					}}
				>
					{t("unlock")}
				</Button>
			)}
		</div>
	);
}
