"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { normalizeLinkHref } from "@/entities/page-block/lib/inline-runs";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export function InlineLinkForm({
	href,
	onSave,
}: {
	href?: string;
	onSave: (href: string | null) => void;
}) {
	const t = useTranslations("blocks.inlineToolbar");
	const errorId = useId();
	const [address, setAddress] = useState(href ?? "");
	const [invalid, setInvalid] = useState(false);

	return (
		<form
			className='flex flex-col gap-2'
			onSubmit={(event) => {
				event.preventDefault();
				event.stopPropagation();
				const next = normalizeLinkHref(address);
				if (next) onSave(next);
				else setInvalid(true);
			}}
		>
			<Input
				autoFocus
				inputMode='url'
				placeholder='https://'
				aria-label={t("linkAddress")}
				aria-invalid={invalid}
				aria-describedby={invalid ? errorId : undefined}
				value={address}
				onChange={(event) => {
					setAddress(event.target.value);
					setInvalid(false);
				}}
			/>
			{invalid && (
				<p id={errorId} role='alert' className='text-xs text-destructive'>
					{t("linkInvalid")}
				</p>
			)}
			<div className='flex justify-end gap-2'>
				{href && (
					<Button
						type='button'
						variant='ghost'
						size='sm'
						onClick={() => onSave(null)}
					>
						{t("removeLink")}
					</Button>
				)}
				<Button type='submit' size='sm'>
					{t("saveLink")}
				</Button>
			</div>
		</form>
	);
}
