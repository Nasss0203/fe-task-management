"use client";

import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useDuplicatePage } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { DropdownMenuItem } from "@/shared/ui/dropdown-menu";

interface DuplicatePageMenuItemProps {
	page: Page;
	onDuplicated?: () => void;
}

export function DuplicatePageMenuItem({
	page,
	onDuplicated,
}: DuplicatePageMenuItemProps) {
	const t = useTranslations("pageActions");
	const router = useRouter();
	const duplicatePage = useDuplicatePage();

	const handleDuplicate = async () => {
		const duplicatedPage = await duplicatePage.mutateAsync({
			pageId: page.id,
			workspaceId: page.workspace_id,
		});

		onDuplicated?.();

		router.push(`/page/${duplicatedPage.id}`);
	};

	return (
		<DropdownMenuItem
			disabled={duplicatePage.isPending}
			onSelect={(event) => {
				event.preventDefault();

				if (duplicatePage.isPending) {
					return;
				}

				handleDuplicate().catch((error) => {
					toast.error(getApiErrorMessage(error, t("duplicateFailed")));
				});
			}}
		>
			<Copy className='size-[15px]' />

			{duplicatePage.isPending ? t("duplicating") : t("duplicate")}
		</DropdownMenuItem>
	);
}
