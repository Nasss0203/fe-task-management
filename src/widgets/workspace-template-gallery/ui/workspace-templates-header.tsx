"use client";

import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/shared/lib/utils";

const TABS = [
	{ href: "/dashboard/templates", key: "marketplace" },
	{ href: "/dashboard/templates/library", key: "library" },
] as const;

/** Shared header for the workspace marketplace and the claimed-templates library. */
export function WorkspaceTemplatesHeader({ description }: { description: string }) {
	const t = useTranslations("marketplace.header");
	const pathname = usePathname();

	return (
		<header className='flex flex-col gap-4'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
				<div className='flex flex-col gap-1'>
					<h1 className='text-2xl font-semibold leading-9'>{t("title")}</h1>
					<p className='text-[13.5px] leading-5 text-muted-foreground'>{description}</p>
				</div>
				<Link
					href='/creator/templates'
					className='inline-flex w-fit items-center gap-1 text-[13px] leading-5 text-muted-foreground hover:text-foreground'
				>
					{t("manage")}
					<ArrowRight className='size-[13px]' />
				</Link>
			</div>

			<nav aria-label={t("sections")} className='flex gap-1 border-b'>
				{TABS.map((tab) => {
					const active = pathname === tab.href;
					return (
						<Link
							key={tab.href}
							href={tab.href}
							aria-current={active ? "page" : undefined}
							className={cn(
								"-mb-px border-b-2 px-3 pb-[9px] pt-2 text-[13.5px] font-medium leading-5 transition-colors",
								active
									? "border-foreground text-foreground"
									: "border-transparent text-muted-foreground hover:text-foreground",
							)}
						>
							{t(tab.key)}
						</Link>
					);
				})}
			</nav>
		</header>
	);
}
