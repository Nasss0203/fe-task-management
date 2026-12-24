"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useUpdatePage } from "@/entities/page/model/page.mutations";
import { DEFAULT_PAGE_ICON } from "@/entities/page/ui/page-surface";
import { EmojiIconPopover } from "@/shared/ui/emoji-icon-popover";

interface EditablePageIconProps {
	pageId: string;
	workspaceId: string;
	icon: string | null | undefined;
}

export function EditablePageIcon({
	pageId,
	workspaceId,
	icon,
}: EditablePageIconProps) {
	const t = useTranslations("pageIcon");
	const updatePage = useUpdatePage();
	const shownIcon = updatePage.isPending
		? updatePage.variables.input.icon
		: icon;

	return (
		<EmojiIconPopover
			value={shownIcon}
			onSelect={(nextIcon) =>
				updatePage.mutate(
					{ pageId, workspaceId, input: { icon: nextIcon } },
					{ onError: () => toast.error(t("failed")) },
				)
			}
		>
			<button
				type='button'
				aria-label={t("change")}
				title={t("change")}
				className='rounded-lg p-1 leading-none transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-muted'
			>
				{shownIcon || DEFAULT_PAGE_ICON}
			</button>
		</EmojiIconPopover>
	);
}
