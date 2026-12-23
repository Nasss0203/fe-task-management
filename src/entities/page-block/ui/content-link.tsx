"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { useSiteHref } from "@/entities/page-block/model/site-pages";

export function ContentLink({
	href,
	className,
	children,
}: {
	href: string;
	className?: string;
	children: ReactNode;
}) {
	const siteHref = useSiteHref(href);

	if (siteHref) {
		return (
			<Link href={siteHref} prefetch={false} className={className}>
				{children}
			</Link>
		);
	}

	return (
		<a
			href={href}
			target='_blank'
			rel='noopener noreferrer'
			className={className}
		>
			{children}
		</a>
	);
}
