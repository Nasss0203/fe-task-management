import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/skeleton";

export const DEFAULT_PAGE_ICON = "📄";

export function PageCover({
	url,
	title = "",
}: {
	url: string;
	title?: string;
}) {
	return (
		<div className='h-64 w-full overflow-hidden'>
			{/* Cover URLs can use arbitrary hosts. */}
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img src={url} alt={title} className='h-full w-full object-cover' />
		</div>
	);
}

export function PageHeader({
	icon,
	iconEditor,
	title,
	titleEditor,
	className,
}: {
	icon?: string | null;
	iconEditor?: ReactNode;
	title?: string | null;
	titleEditor?: ReactNode;
	className?: string;
}) {
	const t = useTranslations("pageSurface");
	return (
		<div
			className={cn(
				"mx-auto flex max-w-[1440px] items-center gap-1 px-4 pt-10 md:px-16 lg:px-24",
				className,
			)}
		>
			<div className='mb-3 text-5xl'>
				{iconEditor ?? (icon || DEFAULT_PAGE_ICON)}
			</div>
			<h1 className='min-w-0 flex-1 text-4xl font-bold'>
				{titleEditor ?? (title || t("untitled"))}
			</h1>
		</div>
	);
}

export function PageContent({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"mx-auto mt-14 w-full min-w-0 max-w-[1440px] px-4 md:px-16 lg:px-24",
				className,
			)}
		>
			{children}
		</div>
	);
}

export function PageSkeleton() {
	const t = useTranslations("pageSurface");
	return (
		<div role='status' aria-label={t("loading")} className='w-full min-w-0'>
			<div className='mx-auto flex max-w-[1440px] items-center gap-3 px-4 pt-10 md:px-16 lg:px-24'>
				<Skeleton className='size-12 rounded-lg' />
				<Skeleton className='h-9 w-2/5 max-w-sm' />
			</div>
			<PageContent className='space-y-3'>
				{["w-full", "w-11/12", "w-4/5", "w-full", "w-2/3", "w-3/4"].map(
					(width, index) => (
						<Skeleton key={index} className={cn("h-4", width)} />
					),
				)}
			</PageContent>
		</div>
	);
}
