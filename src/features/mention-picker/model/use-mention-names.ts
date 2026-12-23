"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
	findDatabaseMentionIds,
	findPageMentionIds,
} from "@/entities/comment/lib/mention-text";
import {
	useDatabaseMentionTitles,
	usePage,
	usePageMentionTitles,
} from "@/entities/page/model/page.queries";
import type {
	DatabaseMentionTitle,
	PageMentionTitle,
} from "@/entities/page/model/page.types";
import type { MentionSuggestion } from "./use-mention-menu";

export function useMentionNames({
	pageId,
	enabled,
	storedText,
}: {
	pageId: string;
	enabled: boolean;
	storedText: string;
}) {
	const t = useTranslations("mention");
	const [pickedPages, setPickedPages] = useState<
		Record<string, PageMentionTitle>
	>({});
	const [pickedDatabases, setPickedDatabases] = useState<
		Record<string, DatabaseMentionTitle>
	>({});

	const { data: page } = usePage(pageId, enabled);
	const workspaceId = page?.workspace_id;
	const { data: storedTitles } = usePageMentionTitles(
		workspaceId,
		findPageMentionIds(storedText),
		enabled,
	);
	const { data: storedDatabaseNames } = useDatabaseMentionTitles(
		workspaceId,
		findDatabaseMentionIds(storedText),
		enabled,
	);

	const remember = (suggestion: MentionSuggestion) => {
		if (suggestion.kind === "page") {
			setPickedPages((current) => ({
				...current,
				[suggestion.id]: {
					pageId: suggestion.id,
					title: suggestion.page.title,
					icon: suggestion.page.icon,
				},
			}));
		}
		if (suggestion.kind === "database") {
			setPickedDatabases((current) => ({
				...current,
				[suggestion.id]: {
					databaseId: suggestion.id,
					name: suggestion.database.name,
					pageId: suggestion.database.pageId,
				},
			}));
		}
	};

	const pageTitles = enabled ? { ...pickedPages, ...storedTitles } : undefined;
	const databaseNames = enabled
		? { ...pickedDatabases, ...storedDatabaseNames }
		: undefined;
	const names: Record<string, string | undefined> = {};
	for (const page of Object.values({ ...pageTitles, ...pickedPages })) {
		if (page) names[page.pageId] = page.title || t("untitled");
	}
	for (const database of Object.values({
		...databaseNames,
		...pickedDatabases,
	})) {
		if (database) names[database.databaseId] = database.name || t("untitled");
	}

	return {
		workspaceId,
		pageTitles,
		databaseNames,
		names,
		remember,
	};
}
