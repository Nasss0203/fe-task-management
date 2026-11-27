"use client";

import axios from "axios";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { useCreateWorkspaceLimitRequest } from "@/entities/billing/model/billing.mutations";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { Button } from "@/shared/ui/button";
import { DialogFooter } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";

import { formatMegabytes, type LimitRequestTarget, suggestedLimitAmounts } from "../lib/plan-limit";

const REASON_MAX_LENGTH = 1000;
const CUSTOM = "custom";
const OTHER = "other";

const AMOUNT_LABELS: Record<string, string> = {
	MAX_MEMBERS: "Members you need",
	MAX_TEAMSPACES: "Teamspaces you need",
	MAX_STORAGE_MB: "Storage you need",
};

const REASONS = [
	"Our team is growing",
	"We're starting a new project",
	"We're moving existing work into Taskmanly",
];

function formatAmount(feature: string, amount: number): string {
	return feature === "MAX_STORAGE_MB" ? formatMegabytes(amount) : amount.toLocaleString("en-US");
}

interface ChoiceButtonProps {
	selected: boolean;
	disabled: boolean;
	onSelect: () => void;
	children: string;
}

function ChoiceButton({ selected, disabled, onSelect, children }: ChoiceButtonProps) {
	return (
		<Button
			type='button'
			size='sm'
			variant={selected ? "default" : "outline"}
			aria-pressed={selected}
			disabled={disabled}
			onClick={onSelect}
		>
			{children}
		</Button>
	);
}

interface LimitRequestFormProps {
	workspaceId: string;
	target: LimitRequestTarget;
	onCancel: () => void;
	onSent: () => void;
}

export function LimitRequestForm({ workspaceId, target, onCancel, onSent }: LimitRequestFormProps) {
	const minimum = target.currentLimit + 1;
	const amountOptions = suggestedLimitAmounts(target.currentLimit);
	const defaultAmount = target.currentLimit * 2;
	const [amountChoice, setAmountChoice] = useState<number | typeof CUSTOM>(
		amountOptions.includes(defaultAmount) ? defaultAmount : CUSTOM,
	);
	const [customAmount, setCustomAmount] = useState(String(defaultAmount));
	const [reasonChoice, setReasonChoice] = useState<string | null>(null);
	const [otherReason, setOtherReason] = useState("");
	const [error, setError] = useState<string | null>(null);
	const createRequest = useCreateWorkspaceLimitRequest(workspaceId);
	const isPending = createRequest.isPending;

	const requestedAmount = amountChoice === CUSTOM ? Number(customAmount) : amountChoice;
	const reason = reasonChoice === OTHER ? otherReason.trim() : (reasonChoice ?? "");
	const canSubmit = Number.isInteger(requestedAmount) && requestedAmount >= minimum && reason.length > 0;

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!canSubmit) return;
		setError(null);
		createRequest.mutate(
			{ featureCode: target.feature, requestedAmount, reason },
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
				<p className='text-xs font-medium'>{AMOUNT_LABELS[target.feature] ?? "Amount you need"}</p>
				<div className='flex flex-wrap gap-1.5'>
					{amountOptions.map((option) => (
						<ChoiceButton
							key={option}
							selected={amountChoice === option}
							disabled={isPending}
							onSelect={() => setAmountChoice(option)}
						>
							{formatAmount(target.feature, option)}
						</ChoiceButton>
					))}
					<ChoiceButton
						selected={amountChoice === CUSTOM}
						disabled={isPending}
						onSelect={() => setAmountChoice(CUSTOM)}
					>
						Custom
					</ChoiceButton>
				</div>
				{amountChoice === CUSTOM ? (
					<Input
						aria-label={target.feature === "MAX_STORAGE_MB" ? "Custom amount (MB)" : "Custom amount"}
						type='number'
						inputMode='numeric'
						min={minimum}
						step={1}
						value={customAmount}
						disabled={isPending}
						onChange={(event) => setCustomAmount(event.target.value)}
					/>
				) : null}
				<p className='text-xs text-muted-foreground'>
					Current limit: {formatAmount(target.feature, target.currentLimit)}
				</p>
			</div>

			<div className='space-y-1.5'>
				<p className='text-xs font-medium'>Why do you need more?</p>
				<div className='flex flex-wrap gap-1.5'>
					{[...REASONS, OTHER].map((option) => (
						<ChoiceButton
							key={option}
							selected={reasonChoice === option}
							disabled={isPending}
							onSelect={() => setReasonChoice(option)}
						>
							{option === OTHER ? "Other" : option}
						</ChoiceButton>
					))}
				</div>
				{reasonChoice === OTHER ? (
					<textarea
						aria-label='Your reason'
						value={otherReason}
						rows={3}
						maxLength={REASON_MAX_LENGTH}
						disabled={isPending}
						placeholder='Tell us how your team will use it'
						onChange={(event) => setOtherReason(event.target.value)}
						className='w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'
					/>
				) : null}
			</div>

			{error ? (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			) : null}

			<DialogFooter>
				<Button type='button' variant='ghost' onClick={onCancel} disabled={isPending}>
					Back
				</Button>
				<Button type='submit' disabled={!canSubmit || isPending}>
					{isPending ? "Sending..." : "Send request"}
				</Button>
			</DialogFooter>
		</form>
	);
}
