"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useUpdatePage } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { Input } from "@/shared/ui/input";

interface RenamePageFormProps {
	page: Page;

	onDone: () => void;

	onCancel: () => void;
}

export function RenamePageForm({ page, onDone, onCancel }: RenamePageFormProps) {
	const t = useTranslations("pageActions");
	const tCommon = useTranslations("common");
	const updatePageMutation = useUpdatePage();

	const inputRef = useRef<HTMLInputElement>(null);

	const [title, setTitle] = useState(page.title ?? "");

	useEffect(() => {
		const frame = requestAnimationFrame(() => {
			inputRef.current?.focus();
			inputRef.current?.select();
		});

		return () => cancelAnimationFrame(frame);
	}, []);

	const handleSubmit = () => {
		const normalizedTitle = title.trim();

		if (!normalizedTitle) {
			return;
		}

		if (normalizedTitle === page.title) {
			onDone();

			return;
		}

		updatePageMutation.mutate(
			{
				pageId: page.id,

				workspaceId: page.workspace_id,

				input: {
					title: normalizedTitle,
				},
			},
			{ onSuccess: onDone },
		);
	};

	return (
		<form
			className={[
				"flex items-center gap-1.5",
				"rounded-md",
				"bg-muted/30",
				"px-1",
			].join(" ")}
			onSubmit={(event) => {
				event.preventDefault();

				handleSubmit();
			}}
		>
			{/* Page icon */}
			<div
				className={[
					"flex size-8 shrink-0",
					"items-center justify-center",
					"rounded-md",
					"text-muted-foreground",
				].join(" ")}
			>
				{page.icon ? (
					<span className='text-sm'>{page.icon}</span>
				) : (
					<FileText className='size-4' />
				)}
			</div>

			{/* Rename input */}
			<Input
				ref={inputRef}
				value={title}
				disabled={updatePageMutation.isPending}
				placeholder={tCommon("untitled")}
				aria-label={t("rename")}
				className={[
					"h-8 min-w-0 flex-1",
					"border-0",
					"bg-transparent",
					"px-1.5",
					"text-sm",
					"shadow-none",

					"focus-visible:ring-0",
					"focus-visible:ring-offset-0",
				].join(" ")}
				onChange={(event) => {
					setTitle(event.target.value);
				}}
				onKeyDown={(event) => {
					event.stopPropagation();

					if (event.key === "Escape") {
						onCancel();
					}
				}}
			/>
		</form>
	);
}
