"use client";

import { useState } from "react";

import { useSettingsDialog } from "@/features/workspace-settings/model/use-settings-dialog";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

import { useBillingDialog } from "../model/use-billing-dialog";
import { usePlanLimitDialog } from "../model/use-plan-limit-dialog";
import { LimitRequestForm } from "./limit-request-form";

export function PlanLimitDialog() {
	const notice = usePlanLimitDialog((state) => state.notice);
	const workspaceId = usePlanLimitDialog((state) => state.workspaceId);
	const closeNotice = usePlanLimitDialog((state) => state.close);
	const [requesting, setRequesting] = useState(false);

	if (!notice) return null;

	const close = () => {
		setRequesting(false);
		closeNotice();
	};
	const requestTarget = workspaceId ? notice.requestMore : null;

	const runAction = () => {
		close();
		if (notice.action === "upgrade") {
			useBillingDialog.getState().setOpen(true);
		} else if (notice.action === "manage-storage") {
			const settings = useSettingsDialog.getState();
			settings.setSection("storage");
			settings.setOpen(true);
		}
	};

	return (
		<Dialog open onOpenChange={(open) => !open && close()}>
			<DialogContent className='gap-6 sm:max-w-[420px]'>
				<DialogHeader className='text-left'>
					<DialogTitle className='text-base'>
						{requesting ? "Request a higher limit" : notice.title}
					</DialogTitle>
					<DialogDescription className='leading-6'>
						{requesting
							? "An administrator reviews the request. You'll get the result in Inbox."
							: notice.description}
					</DialogDescription>
				</DialogHeader>

				{requesting && requestTarget && workspaceId ? (
					<LimitRequestForm
						workspaceId={workspaceId}
						target={requestTarget}
						onCancel={() => setRequesting(false)}
						onSent={close}
					/>
				) : (
					<DialogFooter>
						{notice.action || requestTarget ? (
							<>
								<Button type='button' variant='ghost' onClick={close}>
									Not now
								</Button>
								{requestTarget ? (
									<Button
										type='button'
										variant={notice.action ? "outline" : "default"}
										onClick={() => setRequesting(true)}
									>
										Request more
									</Button>
								) : null}
								{notice.action ? (
									<Button type='button' onClick={runAction}>
										{notice.actionLabel}
									</Button>
								) : null}
							</>
						) : (
							<Button type='button' onClick={close}>
								Got it
							</Button>
						)}
					</DialogFooter>
				)}
			</DialogContent>
		</Dialog>
	);
}
