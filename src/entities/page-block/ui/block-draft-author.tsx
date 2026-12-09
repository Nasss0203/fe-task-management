"use client";

import { useTranslations } from "next-intl";

export function BlockDraftAuthor({ name }: { name: string | null }) {
	const t = useTranslations("blocks");

	if (!name) return null;

	return (
		<span
			role='status'
			className='pointer-events-none absolute -top-4 right-0 rounded bg-primary px-1.5 text-[11px] leading-4 text-primary-foreground'
		>
			{t("someoneTyping", { name })}
		</span>
	);
}
