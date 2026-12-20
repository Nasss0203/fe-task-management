"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { parseCellDraft, toCellDraft } from "../model/template-preview-cell";

interface EditableCellValueProps {
	type: string;
	name: string;
	value: unknown;
	children: ReactNode;
	onValueChange: (value: unknown) => void;
}

export function EditableCellValue({
	type,
	name,
	value,
	children,
	onValueChange,
}: EditableCellValueProps) {
	const t = useTranslations("templatePreview");
	const [draft, setDraft] = useState<string | null>(null);

	if (draft === null) {
		return (
			<button
				type='button'
				aria-label={t("editNamed", { name })}
				className='flex min-h-8 w-full items-center text-left'
				onClick={() => setDraft(toCellDraft(type, value))}
			>
				{children}
			</button>
		);
	}

	const commit = () => {
		const parsed = parseCellDraft(type, draft, value);
		setDraft(null);
		if (parsed.ok && JSON.stringify(parsed.value) !== JSON.stringify(value ?? null)) {
			onValueChange(parsed.value);
		}
	};

	return (
		<input
			autoFocus
			aria-label={name}
			type={type === "DATE" ? "date" : type === "EMAIL" ? "email" : type === "URL" ? "url" : "text"}
			inputMode={type === "NUMBER" ? "decimal" : type === "PHONE" ? "tel" : undefined}
			value={draft}
			onChange={(event) => setDraft(event.target.value)}
			onBlur={commit}
			onKeyDown={(event) => {
				if (event.key === "Enter") {
					event.preventDefault();
					event.currentTarget.blur();
				}
				if (event.key === "Escape") {
					event.preventDefault();
					setDraft(null);
				}
			}}
			className='h-8 w-full min-w-0 rounded-sm bg-transparent px-1 text-[13.5px] outline-none ring-1 ring-ring/50'
		/>
	);
}
