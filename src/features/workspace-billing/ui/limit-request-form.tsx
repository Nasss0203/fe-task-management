"use client";

import axios from "axios";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { useCreateWorkspaceLimitRequest } from "@/entities/billing/model/billing.mutations";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import { DialogFooter } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import type { LimitRequestTarget } from "../lib/plan-limit";

const REASON_MAX_LENGTH = 1000;

const AMOUNT_LABELS: Record<string, string> = {
	MAX_MEMBERS: "Members you need",
	MAX_TEAMSPACES: "Teamspaces you need",
	MAX_STORAGE_MB: "Storage you need (MB)",
	MAX_FILE_SIZE_MB: "Largest file you need to upload (MB)",
};

interface LimitRequestFormProps {
	workspaceId: string;
	target: LimitRequestTarget;
	onCancel: () => void;
	onSent: () => void;
}

export function LimitRequestForm({ workspaceId, target, onCancel, onSent }: LimitRequestFormProps) {
	const minimum = target.currentLimit + 1;
	const [amount, setAmount] = useState(String(target.currentLimit * 2));
	const [reason, setReason] = useState("");
	const [error, setError] = useState<string | null>(null);
	const createRequest = useCreateWorkspaceLimitRequest(workspaceId);

	const requestedAmount = Number(amount);
	const canSubmit =
		Number.isInteger(requestedAmount) && requestedAmount >= minimum && reason.trim().length > 0;

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!canSubmit) return;
		setError(null);
		createRequest.mutate(
			{ featureCode: target.feature, requestedAmount, reason: reason.trim() },
			{
				onSuccess: () => {
					toast.success("Request sent. You'll get an Inbox notification when it's reviewed.");
					onSent();
				},
				onError: (requestError) => {
					setError(
						axios.isAxiosError(requestError) && requestError.response?.status === 409
							? "A request for this limit is already pending review."
							: getApiErrorMessage(requestError, "Couldn't send the request. Try again."),
					);
				},
			},
		);
	};

	return (
		<form onSubmit={submit} className='flex flex-col gap-4'>
			<div className='space-y-1.5'>
				<Label htmlFor='limit-request-amount' className='text-xs font-medium'>
					{AMOUNT_LABELS[target.feature] ?? "Amount you need"}
				</Label>
				<Input
					id='limit-request-amount'
					type='number'
					inputMode='numeric'
					min={minimum}
					step={1}
					value={amount}
					disabled={createRequest.isPending}
					onChange={(event) => setAmount(event.target.value)}
				/>
				<p className='text-xs text-muted-foreground'>Current limit: {target.currentLimit.toLocaleString("en-US")}</p>
			</div>

			<div className='space-y-1.5'>
				<Label htmlFor='limit-request-reason' className='text-xs font-medium'>
					Why do you need more?
				</Label>
				<textarea
					id='limit-request-reason'
					value={reason}
					rows={3}
					maxLength={REASON_MAX_LENGTH}
					disabled={createRequest.isPending}
					placeholder='Tell us how your team will use it'
					onChange={(event) => setReason(event.target.value)}
					className='w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'
				/>
			</div>

			{error ? (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			) : null}

			<DialogFooter>
				<Button type='button' variant='ghost' onClick={onCancel} disabled={createRequest.isPending}>
					Back
				</Button>
				<Button type='submit' disabled={!canSubmit || createRequest.isPending}>
					{createRequest.isPending ? "Sending..." : "Send request"}
				</Button>
			</DialogFooter>
		</form>
	);
}
