"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/shared/ui/button";

export function ConnectionErrorScreen() {
	const t = useTranslations("common");

	return (
		<main className='flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center'>
			<div className='flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8'>
				<h1 className='text-xl font-semibold tracking-tight text-foreground sm:text-2xl'>
					{t("connectionErrorTitle")}
				</h1>

				<p className='mt-2 max-w-xs text-sm text-muted-foreground'>
					{t("connectionErrorDescription")}
				</p>

				<Button
					onClick={() => window.location.reload()}
					className='mt-6 h-9 rounded-lg bg-foreground px-5 text-background transition-colors hover:bg-foreground/90'
				>
					<RefreshCw className='mr-2 h-3.5 w-3.5' />
					{t("tryAgain")}
				</Button>
			</div>
		</main>
	);
}
