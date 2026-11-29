"use client";

import { useTranslations } from "next-intl";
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
	const t = useTranslations("billing.planLimit");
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
						{requesting ? t("requestTitle") : notice.title}
					</DialogTitle>
					<DialogDescription className='leading-6'>
						{requesting
							? t("requestDescription")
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
									{t("notNow")}
								</Button>
								{requestTarget ? (
									<Button
										type='button'
										variant={notice.action ? "outline" : "default"}
										onClick={() => setRequesting(true)}
									>
										{t("requestMore")}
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
								{t("gotIt")}
							</Button>
						)}
					</DialogFooter>
				)}
			</DialogContent>
		</Dialog>
	);
}
