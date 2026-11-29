"use client";

import { Check, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/utils";

export type AiDraftStatus =
	| "review"
	| "preview"
	| "needs-info"
	| "processing"
	| "stale"
	| "applied"
	| "discarded"
	| "failed";

const STATUS_CLASS_NAMES: Record<AiDraftStatus, string> = {
	review:
		"bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300",
	preview: "bg-muted text-muted-foreground",
	"needs-info":
		"bg-[#fbf3db] text-[#b07b00] dark:bg-amber-500/15 dark:text-amber-300",
	processing:
		"bg-[#eeeffc] text-[#5e6ad2] dark:bg-indigo-500/15 dark:text-indigo-300",
	stale: "bg-muted text-muted-foreground",
	applied:
		"bg-[#e9f6ec] text-[#2f9e44] dark:bg-emerald-500/15 dark:text-emerald-300",
	discarded: "bg-muted text-muted-foreground",
	failed:
		"bg-[#fdecec] text-[#e5484d] dark:bg-red-500/15 dark:text-red-300",
};

export function AiDraftStatusBadge({ status }: { status: AiDraftStatus }) {
	const t = useTranslations("aiChat.status");

	return (
		<span
			className={cn(
				"inline-flex shrink-0 items-center gap-1 rounded-[10px] px-2 py-0.5 text-[11.5px] font-medium leading-[17px]",
				STATUS_CLASS_NAMES[status],
			)}
		>
			{status === "applied" && <Check className='size-3' aria-hidden='true' />}
			{status === "processing" && (
				<Loader2 className='size-3 animate-spin' aria-hidden='true' />
			)}
			{t(status)}
		</span>
	);
}
