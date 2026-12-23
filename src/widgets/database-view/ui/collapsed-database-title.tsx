"use client";

import { useTranslations } from "next-intl";

import {
	useDatabase,
	useSharedDatabase,
} from "@/entities/database/model/database.queries";

import { DatabaseTitle, ReadOnlyDatabaseTitle } from "./database-title";

interface CollapsedDatabaseTitleProps {
	databaseId: string;
	readOnly?: boolean;
	shareToken?: string;
}

export function CollapsedDatabaseTitle({
	databaseId,
	readOnly = false,
	shareToken,
}: CollapsedDatabaseTitleProps) {
	const t = useTranslations("db.view");
	const shared = Boolean(shareToken);
	const databaseQuery = useDatabase(databaseId, !shared);
	const sharedDatabaseQuery = useSharedDatabase(databaseId, shareToken, shared);
	const { data: database, isLoading } = shared
		? sharedDatabaseQuery
		: databaseQuery;

	if (!database) {
		return (
			<p className='py-2 text-sm text-muted-foreground'>
				{isLoading ? t("loadingDatabase") : t("notFound")}
			</p>
		);
	}

	return readOnly ? (
		<ReadOnlyDatabaseTitle name={database.name} />
	) : (
		<DatabaseTitle databaseId={database.id} name={database.name} />
	);
}
