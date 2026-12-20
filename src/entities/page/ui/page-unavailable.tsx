import { useTranslations } from "next-intl";
import { FileQuestion, LockKeyhole } from "lucide-react";
import Link from "next/link";

import { Button } from "@/shared/ui/button";

interface PageUnavailableProps {
	/**
	 * BE trả 403 cho cả page không tồn tại lẫn không có quyền,
	 * nên "no-access" không khẳng định page có tồn tại.
	 */
	reason: "no-access" | "not-found";
}

const COPY = {
	"no-access": {
		icon: LockKeyhole,
	},
	"not-found": {
		icon: FileQuestion,
	},
} as const;

export function PageUnavailable({ reason }: PageUnavailableProps) {
	const t = useTranslations("pageUnavailable");
	const { icon: Icon } = COPY[reason];
	const title = t(`${reason}.title`);
	const description = t(`${reason}.description`);

	return (
		<div className='flex min-h-[60vh] w-full items-center justify-center px-6 py-16'>
			<div className='flex w-full max-w-md flex-col items-center text-center'>
				<div className='mb-5 flex size-12 items-center justify-center rounded-xl border border-border bg-secondary/60 text-muted-foreground'>
					<Icon className='size-5' />
				</div>

				<h1 className='text-xl font-semibold tracking-tight'>{title}</h1>

				<p className='mt-2 text-sm leading-6 text-muted-foreground'>
					{description}
				</p>

				<Button asChild variant='outline' className='mt-6'>
					<Link href='/dashboard'>{t("backHome")}</Link>
				</Button>
			</div>
		</div>
	);
}
