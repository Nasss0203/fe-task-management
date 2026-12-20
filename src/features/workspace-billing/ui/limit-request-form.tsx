"use client";

import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { useCreateWorkspaceLimitRequest } from "@/entities/billing/model/billing.mutations";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { toIntlLocale } from "@/shared/lib/locale-format";
import { Button } from "@/shared/ui/button";
import { DialogFooter } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";

import { formatMegabytes, type LimitRequestTarget, suggestedLimitAmounts } from "../lib/plan-limit";

const REASON_MAX_LENGTH = 1000;
const CUSTOM = "custom";
const OTHER = "other";

const REASONS = [
	{ key: "growing", value: "Our team is growing" },
	{ key: "newProject", value: "We're starting a new project" },
	{ key: "moving", value: "We're moving existing work into Taskmanly" },
] as const;

function formatAmount(feature: string, amount: number, locale: string): string {
	return feature === "MAX_STORAGE_MB"
		? formatMegabytes(amount)
		: amount.toLocaleString(toIntlLocale(locale));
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
	const t = useTranslations("billing.limitRequest");
	const locale = useLocale();
	const amountLabelKey = `amounts.${target.feature}` as "amounts.MAX_MEMBERS";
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
					toast.success(t("sent"));
					onSent();
				},
				onError: (requestError) => {
					setError(
						axios.isAxiosError(requestError) && requestError.response?.status === 409
							? t("pending")
							: getApiErrorMessage(requestError, t("failed")),
					);
				},
			},
		);
	};

	return (
		<form onSubmit={submit} className='flex flex-col gap-4'>
			<div className='space-y-1.5'>
				<p className='text-xs font-medium'>{t.has(amountLabelKey) ? t(amountLabelKey) : t("amounts.other")}</p>
				<div className='flex flex-wrap gap-1.5'>
					{amountOptions.map((option) => (
						<ChoiceButton
							key={option}
							selected={amountChoice === option}
							disabled={isPending}
							onSelect={() => setAmountChoice(option)}
						>
							{formatAmount(target.feature, option, locale)}
						</ChoiceButton>
					))}
					<ChoiceButton
						selected={amountChoice === CUSTOM}
						disabled={isPending}
						onSelect={() => setAmountChoice(CUSTOM)}
					>
						{t("custom")}
					</ChoiceButton>
				</div>
				{amountChoice === CUSTOM ? (
					<Input
						aria-label={target.feature === "MAX_STORAGE_MB" ? t("customAmountMb") : t("customAmount")}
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
					{t("currentLimit", {
						amount: formatAmount(target.feature, target.currentLimit, locale),
					})}
				</p>
			</div>

			<div className='space-y-1.5'>
				<p className='text-xs font-medium'>{t("why")}</p>
				<div className='flex flex-wrap gap-1.5'>
					{REASONS.map((option) => (
						<ChoiceButton
							key={option.key}
							selected={reasonChoice === option.value}
							disabled={isPending}
							onSelect={() => setReasonChoice(option.value)}
						>
							{t(`reasons.${option.key}`)}
						</ChoiceButton>
					))}
					<ChoiceButton
						selected={reasonChoice === OTHER}
						disabled={isPending}
						onSelect={() => setReasonChoice(OTHER)}
					>
						{t("other")}
					</ChoiceButton>
				</div>
				{reasonChoice === OTHER ? (
					<textarea
						aria-label={t("reason")}
						value={otherReason}
						rows={3}
						maxLength={REASON_MAX_LENGTH}
						disabled={isPending}
						placeholder={t("reasonPlaceholder")}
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
					{t("back")}
				</Button>
				<Button type='submit' disabled={!canSubmit || isPending}>
					{isPending ? t("sending") : t("send")}
				</Button>
			</DialogFooter>
		</form>
	);
}
