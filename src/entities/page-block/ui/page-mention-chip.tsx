"use client";

import { useTranslations } from "next-intl";
import { Database } from "lucide-react";
import Link from "next/link";
import { createContext, useContext } from "react";

import type {
	DatabaseMentionTitles,
	PageMentionTitles,
} from "@/entities/page/model/page.types";
import { useSitePage } from "@/entities/page-block/model/site-pages";

export const PageMentionTitlesContext = createContext<
	Partial<PageMentionTitles> | undefined
>(undefined);

export const DatabaseMentionTitlesContext = createContext<
	Partial<DatabaseMentionTitles> | undefined
>(undefined);

export function DatabaseMentionChip({ databaseId }: { databaseId: string }) {
	const t = useTranslations("blocks");
	const names = useContext(DatabaseMentionTitlesContext);
	const database = names?.[databaseId];

	if (database) {
		return (
			<Link
				href={`/database/${database.databaseId}`}
				className='rounded-sm bg-accent-soft px-0.5 font-medium text-ring underline-offset-2 hover:underline'
			>
				<Database className='mr-0.5 inline size-[0.9em] align-[-0.1em]' />
				{database.name || t("untitled")}
			</Link>
		);
	}

	return (
		<span className='rounded-sm bg-muted px-0.5 font-medium text-muted-foreground'>
			{names && database === undefined ? "@…" : t("noAccess")}
		</span>
	);
}

export function PageMentionChip({
	pageId,
	pageTitles,
}: {
	pageId: string;
	pageTitles?: Partial<PageMentionTitles>;
}) {
	const t = useTranslations("blocks");
	const contextTitles = useContext(PageMentionTitlesContext);
	const titles = pageTitles ?? contextTitles;
	const sitePage = useSitePage(pageId);
	const page = titles?.[pageId] ?? sitePage;

	if (page) {
		return (
			<Link
				href={sitePage?.href ?? `/page/${pageId}`}
				prefetch={sitePage ? false : undefined}
				className='rounded-sm bg-accent-soft px-0.5 font-medium text-ring underline-offset-2 hover:underline'
			>
				{page.icon ? `${page.icon} ` : ""}
				{page.title || t("untitled")}
			</Link>
		);
	}

	return (
		<span className='rounded-sm bg-muted px-0.5 font-medium text-muted-foreground'>
			{titles && titles[pageId] === undefined ? "@…" : t("noAccess")}
		</span>
	);
}
