"use client";

import { Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";

import { useSetPageLock } from "@/entities/page/model/page.mutations";
import type { Page } from "@/entities/page/model/page.types";

import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { DropdownMenuItem } from "@/shared/ui/dropdown-menu";

interface LockPageMenuItemProps {
	page: Page;
	onDone?: () => void;
}

export function LockPageMenuItem({ page, onDone }: LockPageMenuItemProps) {
	const setPageLock = useSetPageLock();

	if (!page.canLock) {
		return null;
	}

	const locked = Boolean(page.isLocked);

	return (
		<DropdownMenuItem
			disabled={setPageLock.isPending}
			onSelect={() => {
				setPageLock.mutate(
					{
						pageId: page.id,
						workspaceId: page.workspace_id,
						locked: !locked,
					},
					{
						onError: (error) => {
							toast.error(
								getApiErrorMessage(error, "Unable to change the page lock."),
							);
						},
					},
				);
				onDone?.();
			}}
		>
			{locked ? (
				<LockOpen className='size-[15px]' />
			) : (
				<Lock className='size-[15px]' />
			)}
			{locked ? "Unlock page" : "Lock page"}
		</DropdownMenuItem>
	);
}
