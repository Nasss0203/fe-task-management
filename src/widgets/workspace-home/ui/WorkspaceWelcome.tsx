"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/shared/ui/skeleton";
import { getTimeGreeting } from "../lib/format-relative-time";

interface WorkspaceWelcomeProps {
	workspaceName?: string;
	userName?: string;
	isLoading?: boolean;
}

export function WorkspaceWelcome({
	workspaceName,
	userName,
	isLoading = false,
}: WorkspaceWelcomeProps) {
	const t = useTranslations("home");
	const greeting = t(`greeting.${getTimeGreeting()}`);

	if (isLoading) {
		return (
			<div className='space-y-2'>
				<Skeleton className='h-8 w-56 sm:h-9' />
				<Skeleton className='h-5 w-40' />
			</div>
		);
	}

	return (
		<div className='space-y-1'>
			<h1 className='text-2xl font-bold tracking-tight text-foreground sm:text-[30px] sm:leading-[1.5]'>
				{workspaceName || t("workspace")}
			</h1>
			<p className='text-sm text-muted-foreground sm:text-[15px]'>
				{greeting}, {userName || t("defaultUserName")}
			</p>
		</div>
	);
}
