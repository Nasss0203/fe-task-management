import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowLeft, Home } from "lucide-react";

import { Button } from "@/shared/ui/button";

export default function NotFound() {
	const t = useTranslations("common");
	return (
		<main className='flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center'>
			<div className='flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8'>
				<h1 className='select-none font-mono text-5xl font-semibold leading-none text-muted-foreground/50'>
					{t("notFoundCode")}
				</h1>

				<h2 className='mt-4 text-xl font-semibold tracking-tight text-foreground sm:text-2xl'>
					{t("notFound")}
				</h2>

				<p className='mt-2 max-w-xs text-sm text-muted-foreground'>
					{t("notFoundDescription")}
				</p>

				<div className='mt-6 flex w-full flex-col justify-center gap-2.5 sm:flex-row'>
					<Button
						asChild
						className='h-9 rounded-lg bg-foreground px-5 text-background transition-colors hover:bg-foreground/90'
					>
						<Link href='/'>
							<Home className='mr-2 h-3.5 w-3.5' />
							{t("home")}
						</Link>
					</Button>

					<Button
						asChild
						variant='outline'
						className='h-9 rounded-lg border-border px-5 transition-colors hover:bg-accent'
					>
						<Link href='/sign-in'>
							<ArrowLeft className='mr-2 h-3.5 w-3.5' />
							{t("signIn")}
						</Link>
					</Button>
				</div>
			</div>
		</main>
	);
}
