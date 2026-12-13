"use client";

import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Skeleton } from "@/shared/ui/skeleton";

interface UserGuideShellProps {
	isLoading: boolean;
	isGuest: boolean;
	children: ReactNode;
}

export function UserGuideShell({
	isLoading,
	isGuest,
	children,
}: UserGuideShellProps) {
	if (isGuest) notFound();

	return (
		<div className='mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-12 sm:px-6'>
			{isLoading ? (
				<div role='status' className='flex flex-col gap-4'>
					<Skeleton className='h-9 w-48' />
					<Skeleton className='h-5 w-72 max-w-full' />
					<Skeleton className='h-48 w-full rounded-xl' />
				</div>
			) : (
				children
			)}
		</div>
	);
}
