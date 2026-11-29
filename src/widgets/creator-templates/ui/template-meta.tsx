import { useTranslations } from "next-intl";
import { Globe, LayoutTemplate, Lock, Users } from "lucide-react";

import type {
	PageTemplate,
	TemplateStatus,
	TemplateVisibility,
} from "@/entities/template";
import { cn } from "@/shared/lib/utils";

const STATUS_DOT: Record<TemplateStatus, string> = {
	DRAFT: "bg-amber-500",
	PUBLISHED: "bg-emerald-500",
	ARCHIVED: "bg-muted-foreground/50",
};

export const VISIBILITY_ICON: Record<TemplateVisibility, typeof Lock> = {
	PRIVATE: Lock,
	WORKSPACE: Users,
	PUBLIC: Globe,
};

/**
 * The backend never moves `template.status` to PUBLISHED (only versions and
 * listings are published), so it only tells us about ARCHIVED. Otherwise the
 * status is that of the newest version, matching what the list endpoint returns.
 */
export function getTemplateDisplayStatus(
	templateStatus: TemplateStatus,
	newestVersionPublished: boolean,
): TemplateStatus {
	if (templateStatus === "ARCHIVED") return "ARCHIVED";
	return newestVersionPublished ? "PUBLISHED" : "DRAFT";
}

export function TemplateStatusLabel({
	status,
	className,
}: {
	status: TemplateStatus;
	className?: string;
}) {
	const t = useTranslations("creator.status");

	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 text-sm text-muted-foreground",
				className,
			)}
		>
			<span className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[status])} />
			{t(status)}
		</span>
	);
}

export function TemplateVisibilityLabel({
	visibility,
	className,
}: {
	visibility: TemplateVisibility;
	className?: string;
}) {
	const t = useTranslations("creator.visibility");
	const Icon = VISIBILITY_ICON[visibility];

	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 text-sm text-muted-foreground",
				className,
			)}
		>
			<Icon className='size-3.5 shrink-0' />
			{t(visibility)}
		</span>
	);
}

export function TemplateIcon({
	template,
	className,
}: {
	template: Pick<PageTemplate, "icon">;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-muted/80 text-sm",
				className,
			)}
		>
			{template.icon || (
				<LayoutTemplate className='size-[50%] text-muted-foreground' />
			)}
		</span>
	);
}
