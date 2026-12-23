"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { useRenameDatabase } from "@/entities/database/model/database.mutations";

export function ReadOnlyDatabaseTitle({ name }: { name: string }) {
	const t = useTranslations("db.view");

	return (
		<h3 className='mb-2 truncate px-1 py-0.5 text-2xl font-bold tracking-[-0.02em]'>
			{name || t("untitledDatabase")}
		</h3>
	);
}

export function DatabaseTitle({
	databaseId,
	name,
}: {
	databaseId: string;
	name: string;
}) {
	const t = useTranslations("db.title");
	const renameMutation = useRenameDatabase(databaseId);
	const [draft, setDraft] = useState(name);
	const [syncedName, setSyncedName] = useState(name);

	if (name !== syncedName) {
		setSyncedName(name);
		setDraft(name);
	}

	const save = () => {
		const next = draft.trim();
		if (!next || next === name) {
			setDraft(name);
			return;
		}
		renameMutation.mutate(next, {
			onError: () => {
				setDraft(name);
				toast.error(t("renameFailed"));
			},
		});
	};

	return (
		<input
			value={draft}
			onChange={(event) => setDraft(event.target.value)}
			onBlur={save}
			onKeyDown={(event) => {
				if (event.key === "Enter") event.currentTarget.blur();
				if (event.key === "Escape") {
					setDraft(name);
					event.currentTarget.blur();
				}
			}}
			maxLength={255}
			placeholder={t("untitled")}
			aria-label={t("name")}
			className='mb-2 w-full min-w-0 truncate rounded-md border-0 bg-transparent px-1 py-0.5 text-2xl font-bold tracking-[-0.02em] outline-none placeholder:text-faint hover:bg-muted/60 focus-visible:bg-muted/60'
		/>
	);
}
