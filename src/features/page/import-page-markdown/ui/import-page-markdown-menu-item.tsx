"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { pageApi } from "@/entities/page/api/page.api";
import { pageKeys } from "@/entities/page/model/page.queries";
import type { Page } from "@/entities/page/model/page.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { DropdownMenuItem } from "@/shared/ui/dropdown-menu";

interface ImportPageMarkdownMenuItemProps {
	page: Page;
	onImported?: () => void;
}

export function ImportPageMarkdownMenuItem({
	page,
	onImported,
}: ImportPageMarkdownMenuItemProps) {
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
			toast.success(`Imported ${result.title}`, {
				description:
					warnings > 0
						? `${warnings} ${warnings === 1 ? "warning" : "warnings"}: ${result.warnings[0].message}`
						: undefined,
			});
			onImported?.();
			router.push(`/page/${result.pageId}`);
		} catch (error) {
			toast.error(getApiErrorMessage(error, "Couldn't import this file"));
		} finally {
			setIsImporting(false);
		}
	};

	return (
		<>
			<input
				ref={inputRef}
				type='file'
				accept='.md,.markdown,text/markdown'
				aria-label='Markdown file'
				className='hidden'
				onChange={(event) => void handleFile(event)}
			/>
			<DropdownMenuItem
				disabled={isImporting}
				onSelect={(event) => {
					event.preventDefault();
					if (!isImporting) inputRef.current?.click();
				}}
			>
				<FileUp className='size-[15px]' />
				{isImporting ? "Importing..." : "Import Markdown"}
			</DropdownMenuItem>
		</>
	);
}
