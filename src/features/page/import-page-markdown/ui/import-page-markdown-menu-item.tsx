"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { pageApi } from "@/entities/page/api/page.api";
import { pageKeys } from "@/entities/page/model/page.queries";
import type { Page } from "@/entities/page/model/page.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { DropdownMenuItem } from "@/shared/ui/dropdown-menu";

interface UseImportPageMarkdownOptions {
	page: Page;
	onImported?: () => void;
}

export function useImportPageMarkdown({
	page,
	onImported,
}: UseImportPageMarkdownOptions) {
	const t = useTranslations("pageActions");
	const router = useRouter();
	const queryClient = useQueryClient();
	const inputRef = useRef<HTMLInputElement>(null);
	const [isImporting, setIsImporting] = useState(false);

	const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		setIsImporting(true);
		try {
			const result = await pageApi.importMarkdown(page.id, file);
			await queryClient.invalidateQueries({
				queryKey: pageKeys.byWorkspace(page.workspace_id),
			});
			const warnings = result.warnings.length;
			toast.success(t("imported", { title: result.title }), {
				description:
					warnings > 0
						? t("importWarnings", {
								count: warnings,
								message: result.warnings[0].message,
							})
						: undefined,
			});
			onImported?.();
			router.push(`/page/${result.pageId}`);
		} catch (error) {
			toast.error(getApiErrorMessage(error, t("importFailed")));
		} finally {
			setIsImporting(false);
		}
	};

	const fileInput = (
		<input
			ref={inputRef}
			type='file'
			accept='.md,.markdown,text/markdown'
			aria-label={t("markdownFile")}
			className='hidden'
			onChange={(event) => void handleFile(event)}
		/>
	);

	return {
		fileInput,
		isImporting,
		openPicker: () => inputRef.current?.click(),
	};
}

interface ImportPageMarkdownMenuItemProps {
	isImporting: boolean;
	onPick: () => void;
}

export function ImportPageMarkdownMenuItem({
	isImporting,
	onPick,
}: ImportPageMarkdownMenuItemProps) {
	const t = useTranslations("pageActions");
	return (
		<DropdownMenuItem disabled={isImporting} onSelect={onPick}>
			<FileUp className='size-[15px]' />
			{isImporting ? t("importing") : t("importMarkdown")}
		</DropdownMenuItem>
	);
}
