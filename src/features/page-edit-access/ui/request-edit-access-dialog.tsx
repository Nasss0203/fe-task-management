"use client";

import { useTranslations } from "next-intl";
import { useCreatePageEditRequest } from "@/entities/page-edit-request/model/page-edit-request.mutations";

import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";

interface RequestEditAccessDialogProps {
	pageId: string;
	open: boolean;
	hasPendingEditRequest?: boolean;
	onOpenChange: (open: boolean) => void;
}

export function RequestEditAccessDialog({
	pageId,
	open,
	hasPendingEditRequest = false,
	onOpenChange,
}: RequestEditAccessDialogProps) {
	const t = useTranslations("editAccess");
	const createEditRequest = useCreatePageEditRequest();

	const handleRequest = () => {
		if (createEditRequest.isPending) {
			return;
		}

		createEditRequest.mutate(pageId, {
			onSuccess: () => {
				onOpenChange(false);
			},
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{hasPendingEditRequest
							? t("requested")
							: t("request")}
					</DialogTitle>

					<DialogDescription>
						{hasPendingEditRequest
							? t("pendingDescription")
							: t("description")}
					</DialogDescription>
				</DialogHeader>

				<DialogFooter>
					{hasPendingEditRequest ? (
						<>
							<Button
								variant='outline'
								onClick={() => onOpenChange(false)}
							>
								{t("close")}
							</Button>
							<Button
								disabled={createEditRequest.isPending}
								onClick={handleRequest}
							>
								{createEditRequest.isPending
									? t("sending")
									: t("remind")}
							</Button>
						</>
					) : (
						<>
							<Button
								variant='outline'
								onClick={() => onOpenChange(false)}
							>
								{t("cancel")}
							</Button>

							<Button
								disabled={createEditRequest.isPending}
								onClick={handleRequest}
							>
								{createEditRequest.isPending
									? t("requesting")
									: t("request")}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
