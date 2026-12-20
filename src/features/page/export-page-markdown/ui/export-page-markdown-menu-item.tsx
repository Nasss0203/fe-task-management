"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FileDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
	findDatabaseMentionIds,
	findPageMentionIds,
} from "@/entities/comment/lib/mention-text";
import { databaseApi } from "@/entities/database/api/database.api";
import { pageApi } from "@/entities/page/api/page.api";
import { pageKeys } from "@/entities/page/model/page.queries";
import { databaseKeys } from "@/entities/database/model/database.queries";
import type { Page } from "@/entities/page/model/page.types";
import { pageBlockApi } from "@/entities/page-block/api/page-block.api";
import { buildPageBlockTree } from "@/entities/page-block/lib/build-page-block-tree";
import {
	buildPageMarkdown,
	getMarkdownFileName,
} from "@/entities/page-block/lib/build-page-markdown";
import { pageBlockKeys } from "@/entities/page-block/model/page-block.queries";
import { PageBlockType } from "@/entities/page-block/model/page-block.types";
import { downloadTextFile } from "@/shared/lib/download-text-file";
import { DropdownMenuItem } from "@/shared/ui/dropdown-menu";
import { compareCodeUnits } from "@/shared/lib/compare-code-units";

const MENTION_TITLES_LIMIT = 50;

interface ExportPageMarkdownMenuItemProps {
	page: Page;
	onExported?: () => void;
}

export function ExportPageMarkdownMenuItem({
	page,
	onExported,
}: ExportPageMarkdownMenuItemProps) {
	const t = useTranslations("pageActions");
	const queryClient = useQueryClient();
	const [isExporting, setIsExporting] = useState(false);

	const loadDatabaseNames = async (databaseIds: string[]) => {
		const entries = await Promise.all(
			databaseIds.map(async (databaseId) => {
				try {
					const database = await queryClient.fetchQuery({
						queryKey: databaseKeys.detail(databaseId),
						queryFn: ({ signal }) => databaseApi.getById(databaseId, signal),
					});
					return [databaseId, database.name] as const;
				} catch {
					return [databaseId, undefined] as const;
				}
			}),
		);
		return new Map(entries);
	};

	const loadPageTitles = async (pageIds: string[]) => {
		const titles = new Map<string, string>();
		const ids = [...pageIds].sort(compareCodeUnits);

		for (let start = 0; start < ids.length; start += MENTION_TITLES_LIMIT) {
			const chunk = ids.slice(start, start + MENTION_TITLES_LIMIT);
			try {
				const result = await queryClient.fetchQuery({
					queryKey: pageKeys.mentionTitles(page.workspace_id, chunk),
					queryFn: ({ signal }) =>
						pageApi.mentionTitles(page.workspace_id, chunk, signal),
				});
				for (const [pageId, mention] of Object.entries(result)) {
					if (mention) titles.set(pageId.toLowerCase(), mention.title || "Untitled");
				}
			} catch {
				continue;
			}
		}

		return titles;
	};

	const handleExport = async () => {
		setIsExporting(true);
		try {
			const blocks = await queryClient.fetchQuery({
				queryKey: pageBlockKeys.byPage(page.id),
				queryFn: ({ signal }) => pageBlockApi.getByPage(page.id, signal),
			});
			const databaseIds = [
				...new Set([
					...blocks
						.filter((block) => block.type === PageBlockType.DATABASE_VIEW)
						.map((block) => block.data_config?.database_id)
						.filter((id): id is string => typeof id === "string"),
					...findDatabaseMentionIds(JSON.stringify(blocks)),
				]),
			];
			const [databaseNames, pageTitles] = await Promise.all([
				loadDatabaseNames(databaseIds),
				loadPageTitles(findPageMentionIds(JSON.stringify(blocks))),
			]);

			downloadTextFile(
				buildPageMarkdown(page.title, buildPageBlockTree(blocks), {
					pageUrl: (pageId) => `${window.location.origin}/page/${pageId}`,
					pageTitle: (pageId) => pageTitles.get(pageId),
					databaseName: (databaseId) => databaseNames.get(databaseId),
				}),
				getMarkdownFileName(page.title),
				"text/markdown;charset=utf-8",
			);
			onExported?.();
		} catch {
			toast.error(t("exportFailed"));
		} finally {
			setIsExporting(false);
		}
	};

	return (
		<DropdownMenuItem
			disabled={isExporting}
			onSelect={(event) => {
				event.preventDefault();
				if (!isExporting) void handleExport();
			}}
		>
			<FileDown className='size-[15px]' />
			{isExporting ? t("exporting") : t("exportMarkdown")}
		</DropdownMenuItem>
	);
}
