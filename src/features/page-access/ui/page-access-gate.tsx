"use client";

import { useTranslations } from "next-intl";
import { isAxiosError } from "axios";
import { useEffect } from "react";

import { useCreatePageAccessRequest } from "@/entities/page-access-request/model/page-access-request.mutations";

import { Button } from "@/shared/ui/button";

interface PageAccessGateProps {
	pageId: string;

	token: string;

	hasPendingRequest: boolean;

	isCheckingAccess: boolean;

	onCheckAccess: () => void;
}

export function PageAccessGate({
	pageId,
	token,
	hasPendingRequest,
	isCheckingAccess,
	onCheckAccess,
}: PageAccessGateProps) {
	const t = useTranslations("pageAccess");
	const createRequest = useCreatePageAccessRequest(pageId, token);

	const alreadyPendingError =
		isAxiosError<{
			message?: string;
		}>(createRequest.error) &&
		createRequest.error.response?.status === 409 &&
		createRequest.error.response.data.message ===
			"Access request is already pending";

	useEffect(() => {
		if (hasPendingRequest) {
			createRequest.reset();
		}
	}, [hasPendingRequest, createRequest.reset]);

	const requestSent =
		hasPendingRequest || createRequest.isSuccess || alreadyPendingError;

	const handleRequest = () => {
		if (createRequest.isPending || requestSent) {
			return;
		}

		createRequest.mutate();
	};

	return (
		<div className='flex min-h-screen items-center justify-center p-6'>
			<div className='w-full max-w-md space-y-4 rounded-xl border p-6 text-center'>
				<h1 className='text-xl font-semibold'>{t("title")}</h1>

				<p className='text-sm text-muted-foreground'>
					{t("description")}
				</p>

				{requestSent && (
					<>
						<div role='status' className='text-sm'>
							<p className='font-medium'>{t("requestSent")}</p>

							<p className='text-muted-foreground'>
								{t("waiting")}
							</p>
						</div>

						{/* Once approved, open the page without reloading. */}
						<Button
							type='button'
							variant='outline'
							disabled={isCheckingAccess}
							onClick={onCheckAccess}
						>
							{isCheckingAccess
								? t("checking")
								: t("check")}
						</Button>
					</>
				)}

				{createRequest.isError && !alreadyPendingError && (
					<p role='alert' className='text-sm text-destructive'>
						{t("requestFailed")}
					</p>
				)}

				{!requestSent && (
					<div className='flex flex-wrap justify-center gap-2'>
						<Button
							type='button'
							disabled={createRequest.isPending}
							onClick={handleRequest}
						>
							{createRequest.isPending
								? t("requesting")
								: t("request")}
						</Button>

						<Button
							type='button'
							variant='outline'
							disabled={
								isCheckingAccess || createRequest.isPending
							}
							onClick={onCheckAccess}
						>
							{isCheckingAccess
								? t("checking")
								: t("check")}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
